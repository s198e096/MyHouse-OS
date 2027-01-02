import { useMemo, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, ChevronUp, Sparkles } from "lucide-react-native";
import { PRIMARY, STATUS_COLOR, CATEGORY_META, FREE_SYSTEM_LIMIT, systemIcon } from "../lib/constants.js";
import { useAppData } from "../lib/app-data-context.js";
import { scanRoomPhoto } from "../lib/db.js";
import BackButton from "./BackButton.js";
import SkipButton from "./SkipButton.js";
import MultiPhotoPicker from "./MultiPhotoPicker.js";
import OnboardingTransition from "./OnboardingTransition.js";

// A few angles of the same room, read together as one scan — not a photo
// per candidate item (matches the edge function's own MAX_PHOTOS).
const MAX_PHOTOS_PER_ROOM = 4;

const fieldStyle = { borderWidth: 1, borderColor: "#E0E8D3" };

const SYSTEM_LIMIT_MESSAGE = `You've reached the Free plan limit of ${FREE_SYSTEM_LIMIT} systems, so no more can be added during setup. Upgrade for unlimited systems.`;

// The database refuses a Free account's 11th system with this message (same
// trigger OnboardingScreen.js's appliance checklist already guards against) —
// caught here only as a backstop, since the checklist below stops the user
// from checking more than actually fits.
function isSystemLimitError(err) {
  return /limited to \d+ systems/i.test(err?.message || "");
}

// Rooms photographed during this step, built from the bedroom/bathroom counts
// already collected in the property review step. Living room, kitchen and
// the backyard are always asked about; bedrooms/bathrooms are 0 or more,
// numbered since the data model has no per-room identity for them, only a
// count.
function buildRoomList(bedroomsStr, extraDetails) {
  const bedroomCount = Math.max(0, parseInt(bedroomsStr, 10) || 0);
  // extraDetails.bathrooms comes straight from the RentCast lookup (or a
  // hand-typed value later) and is routinely fractional (half baths) — see
  // the parseFloat handling in HouseDetailsScreen.js. Floored to a room count.
  const bathroomCount = Math.max(0, Math.floor(Number(extraDetails?.bathrooms) || 0));

  return [
    { label: "Living room", roomType: "living_room" },
    { label: "Kitchen", roomType: "kitchen" },
    ...Array.from({ length: bedroomCount }, (_, i) => ({ label: `Bedroom ${i + 1}`, roomType: "bedroom" })),
    ...Array.from({ length: bathroomCount }, (_, i) => ({ label: `Bathroom ${i + 1}`, roomType: "bathroom" })),
    { label: "Garden/Backyard", roomType: "backyard" },
  ];
}

// Matches a detected candidate against the live systems list to decide
// whether it's actually new, or already represented by a system added
// earlier in onboarding (or an earlier, restarted pass) — claiming that
// system's id so a genuinely distinct second item of the same kind isn't
// also suppressed. "appliance" shares one category across every kind of
// appliance (brand holds the name), so category alone isn't a valid match
// there — it also has to match the name, case-insensitively. Every other
// category in scope here is naturally per-instance (two bathrooms each have
// their own toilet), so category presence alone is the right signal there.
// These categories have no model/serial/name of their own to identify them
// by, so the detected candidates would otherwise all be named just
// "Windows", "Toilet", etc. with no way to tell two of them apart in the
// confirm checklist or in the Systems list afterward. Numbered against the
// room instead, in the order they came back: "Living room window 1",
// "Bathroom 1 toilet 1", "Kitchen sink/faucet 1", "Bathroom 2 shower/bathtub
// 1", and so on — one running count per room and category, not per photo.
const UNNAMED_CATEGORY_NOUNS = {
  windows: "window",
  toilet: "toilet",
  sink_faucet: "sink/faucet",
  shower_bathtub: "shower/bathtub",
};

function nameUnidentifiedCandidates(candidates, roomLabel) {
  const counters = {};
  return candidates.map((c) => {
    const noun = UNNAMED_CATEGORY_NOUNS[c.category];
    if (!noun) return c;
    counters[c.category] = (counters[c.category] || 0) + 1;
    return { ...c, name: `${roomLabel} ${noun} ${counters[c.category]}` };
  });
}

function findExistingMatch(candidate, systems, claimedIds) {
  return systems.find((s) => {
    if (claimedIds.has(s.id)) return false;
    if (s.category !== candidate.category) return false;
    if (candidate.category === "appliance") {
      return (s.brand || "").trim().toLowerCase() === (candidate.name || "").trim().toLowerCase();
    }
    return true;
  });
}

function sameUrls(a, b) {
  return !!a && !!b && a.length === b.length && a.every((u, i) => u === b[i]);
}

// Onboarding's room-by-room walkthrough: a photo of each room is scanned for
// candidate systems/appliances (scoped server-side to what's realistic for
// that room type), already-present systems are filtered out before the user
// ever sees them, and the rest are offered as a confirm checklist. Nothing
// here is required — every room can be skipped, and Continue only adds
// whatever stayed checked.
export default function RoomScanOnboardingStep({ bedrooms, extraDetails, onBack, onDone }) {
  const insets = useSafeAreaInsets();
  const { systems, addSystem, isFreePlan } = useAppData();
  const rooms = useMemo(() => buildRoomList(bedrooms, extraDetails), [bedrooms, extraDetails]);

  // A Free account holds at most FREE_SYSTEM_LIMIT systems, and by the time
  // this step runs, HVAC/water-heater/earlier rooms have already used some
  // of that — recomputed live off `systems` on every render, so it reflects
  // whatever this step itself has already added in prior rooms too. Checking
  // more than this would fail to save (the database enforces the real cap),
  // so the checklist below stops at it instead and says why.
  const activeCount = systems.filter((s) => !s.archived).length;
  const slotsLeft = isFreePlan ? Math.max(0, FREE_SYSTEM_LIMIT - activeCount) : Infinity;

  const [roomIndex, setRoomIndex] = useState(0);
  const [phase, setPhase] = useState("photo"); // "photo" | "scanning" | "confirm"
  const [photoUrls, setPhotoUrls] = useState([]);
  const [candidates, setCandidates] = useState([]); // survivors of the dedup filter for the current room
  const [checked, setChecked] = useState({}); // candidate index -> bool
  const [showLow, setShowLow] = useState(false);
  const [scanError, setScanError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingSkip, setConfirmingSkip] = useState(false);
  // Systems already claimed by a candidate match, across the whole walk —
  // lives for this component's lifetime, not persisted, since its only job
  // is to stop one existing system being matched twice.
  const claimedIdsRef = useRef(new Set());
  // Candidate indices (for the current room) already saved by a previous tap
  // of Continue — so if that run stopped partway through (the limit backstop
  // below, or a network error), retrying doesn't re-add the ones that
  // already succeeded.
  const addedIndexRef = useRef(new Set());
  // Per-room memory, keyed by room index, so leaving a room (forward or
  // back) and returning to it doesn't lose its photos — and so that
  // revisiting an already-confirmed room with the same, unchanged photos
  // can just move on instead of re-scanning (and re-billing) them. Holds
  // { photoUrls, scannedPhotoUrls, completed } per room; lives for this
  // component's lifetime only, not persisted across app restarts.
  const roomDataRef = useRef({});

  const room = rooms[roomIndex];
  const isLastRoom = roomIndex === rooms.length - 1;

  // Shows a room's own remembered photos (if any were taken before leaving
  // it), not a blank slate — everything else about the visit (any scan
  // result, checklist) starts fresh, since only the photos themselves are
  // worth carrying over.
  function loadRoomState(index) {
    setPhotoUrls(roomDataRef.current[index]?.photoUrls ?? []);
    setCandidates([]);
    setChecked({});
    setShowLow(false);
    setScanError("");
    setPhase("photo");
    addedIndexRef.current = new Set();
  }

  function goToRoom(index) {
    setRoomIndex(index);
    loadRoomState(index);
  }

  function goToNextRoom() {
    if (isLastRoom) {
      onDone();
    } else {
      goToRoom(roomIndex + 1);
    }
  }

  // Keeps this room's photos in roomDataRef as they're taken, so they
  // survive navigating away before Continue is ever pressed.
  function updatePhotoUrls(urls) {
    setPhotoUrls(urls);
    roomDataRef.current[roomIndex] = { ...roomDataRef.current[roomIndex], photoUrls: urls };
  }

  async function handleScan() {
    const saved = roomDataRef.current[roomIndex];
    if (saved?.completed && sameUrls(saved.scannedPhotoUrls, photoUrls)) {
      // This room was already confirmed with these exact photos — nothing
      // changed, so move on without scanning (and re-billing) them again.
      goToNextRoom();
      return;
    }
    setPhase("scanning");
    setScanError("");
    try {
      const result = await scanRoomPhoto(photoUrls, room.roomType);
      const survivors = [];
      for (const candidate of result.candidates || []) {
        const match = findExistingMatch(candidate, systems, claimedIdsRef.current);
        if (match) {
          claimedIdsRef.current.add(match.id);
        } else {
          survivors.push(candidate);
        }
      }
      const named = nameUnidentifiedCandidates(survivors, room.label);
      setCandidates(named);
      // Pre-check high-confidence items, but never pre-check more than
      // actually fits in the account's remaining slots.
      let slotsForAutoCheck = slotsLeft;
      const initialChecked = {};
      named.forEach((c, i) => {
        if (c.confidence === "high" && slotsForAutoCheck > 0) {
          initialChecked[i] = true;
          slotsForAutoCheck--;
        }
      });
      setChecked(initialChecked);
      setPhase("confirm");
    } catch (err) {
      setScanError(
        err?.limitReached
          ? "You've used all your free room scans. You can still add anything in this room yourself, from the Systems tab."
          : "Couldn't read that photo. Try again, or skip this room and add anything you see yourself."
      );
      setPhase("photo");
    }
  }

  function toggle(i) {
    setChecked((prev) => {
      if (!prev[i]) {
        const checkedCount = Object.values(prev).filter(Boolean).length;
        if (checkedCount >= slotsLeft) return prev; // at the Free plan cap — ignore
      }
      return { ...prev, [i]: !prev[i] };
    });
  }

  async function handleConfirm() {
    setSaving(true);
    setScanError("");
    try {
      for (const [i, candidate] of candidates.entries()) {
        if (!checked[i] || addedIndexRef.current.has(i)) continue;
        const created = await addSystem({ category: candidate.category, brand: candidate.name || null, model: null, location: "" });
        if (created) {
          claimedIdsRef.current.add(created.id);
          addedIndexRef.current.add(i);
        }
      }
      roomDataRef.current[roomIndex] = { photoUrls, scannedPhotoUrls: photoUrls, completed: true };
      goToNextRoom();
    } catch (err) {
      setScanError(isSystemLimitError(err) ? SYSTEM_LIMIT_MESSAGE : "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleSkipRoom() {
    setConfirmingSkip(false);
    goToNextRoom();
  }

  if (phase === "scanning") {
    return <OnboardingTransition icon={Sparkles} message={`Looking at your ${room.label.toLowerCase()}...`} />;
  }

  if (phase === "confirm") {
    const withIndex = candidates.map((c, i) => ({ ...c, i }));
    const high = withIndex.filter((c) => c.confidence === "high");
    const medium = withIndex.filter((c) => c.confidence === "medium");
    const low = withIndex.filter((c) => c.confidence === "low");
    const checkedCount = Object.values(checked).filter(Boolean).length;
    const atLimit = isFreePlan && checkedCount >= slotsLeft;

    const renderRow = ({ category, name, i }) => {
      const Icon = systemIcon({ category, brand: name });
      const label = name || CATEGORY_META[category]?.label || category;
      const isChecked = !!checked[i];
      return (
        <Pressable key={i} onPress={() => toggle(i)} className="flex-row items-center gap-2.5 py-2.5 active:opacity-60">
          <View
            className="items-center justify-center rounded"
            style={{ width: 20, height: 20, backgroundColor: isChecked ? PRIMARY : "white", borderWidth: isChecked ? 0 : 1, borderColor: "#D8D5CB" }}
          >
            {isChecked && <Check size={14} color="white" />}
          </View>
          <View className="items-center justify-center rounded-lg" style={{ width: 28, height: 28, backgroundColor: "#F5F8F0" }}>
            <Icon size={14} color="#5F5B50" />
          </View>
          <Text className="text-[13.5px] text-stone-800 flex-1">{label}</Text>
        </Pressable>
      );
    };

    return (
      <ScrollView
        className="flex-1 bg-[#F5F8F0] px-4"
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <BackButton onPress={() => setPhase("photo")} className="mb-3" />
        <Text className="text-[17px] font-semibold text-stone-900 mb-1">{room.label}</Text>
        <Text className="text-[12.5px] text-stone-500 mb-4">
          {candidates.length === 0
            ? "Nothing new to add here — anything we noticed is already in your home."
            : "Here's what we noticed. Uncheck anything that's wrong, or that you don't want to add."}
        </Text>

        {candidates.length > 0 && atLimit && (
          <Text className="text-[12px] mb-3" style={{ color: STATUS_COLOR.yellow }}>{SYSTEM_LIMIT_MESSAGE}</Text>
        )}

        {candidates.length > 0 && (
          <View className="rounded-xl bg-white px-3 mb-4" style={fieldStyle}>
            {[...high, ...medium].map(renderRow)}
            {low.length > 0 && (
              <>
                <Pressable onPress={() => setShowLow((v) => !v)} className="flex-row items-center justify-between py-2.5 active:opacity-60">
                  <Text className="text-[12px] text-stone-400">
                    {showLow ? "Hide less likely items" : `Show ${low.length} more possible item${low.length > 1 ? "s" : ""}`}
                  </Text>
                  {showLow ? <ChevronUp size={14} color="#9C978C" /> : <ChevronDown size={14} color="#9C978C" />}
                </Pressable>
                {showLow && low.map(renderRow)}
              </>
            )}
          </View>
        )}

        {!!scanError && <Text className="text-[12px] mb-2" style={{ color: STATUS_COLOR.red }}>{scanError}</Text>}

        <Pressable
          onPress={handleConfirm}
          disabled={saving}
          className="w-full py-2.5 rounded-lg items-center mb-2 active:opacity-60"
          style={{ backgroundColor: PRIMARY, opacity: saving ? 0.6 : undefined }}
        >
          <Text className="text-[13.5px] font-semibold text-white">{saving ? "Saving..." : isLastRoom ? "Finish" : "Continue"}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  // phase === "photo"
  return (
    <>
      <ScrollView
        className="flex-1 bg-[#F5F8F0] px-4"
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <BackButton
          onPress={roomIndex === 0 ? onBack : () => goToRoom(roomIndex - 1)}
          className="mb-3"
        />

        <Text className="text-[17px] font-semibold text-stone-900 mb-1">Take a picture of your {room.label.toLowerCase()}</Text>
        <Text className="text-[12.5px] text-stone-500 mb-4">
          We&apos;ll look for things like appliances, windows and fixtures, and you can pick which ones to add. Add a few photos from different angles to capture everything in the room.
        </Text>

        <MultiPhotoPicker photoUrls={photoUrls} onChange={updatePhotoUrls} max={MAX_PHOTOS_PER_ROOM} />

        {!!scanError && <Text className="text-[12px] mb-2" style={{ color: STATUS_COLOR.red }}>{scanError}</Text>}
        {photoUrls.length === 0 && (
          <Text className="text-[12px] text-stone-400 mb-2">Add a picture above to continue, or skip this room below.</Text>
        )}

        <Pressable
          onPress={handleScan}
          disabled={photoUrls.length === 0}
          className="w-full py-2.5 rounded-lg items-center mb-2 active:opacity-60"
          style={{ backgroundColor: PRIMARY, opacity: photoUrls.length === 0 ? 0.5 : undefined }}
        >
          <Text className="text-[13.5px] font-semibold text-white">Continue</Text>
        </Pressable>

        <SkipButton label={`Skip ${room.label.toLowerCase()}`} onPress={() => setConfirmingSkip(true)} className="self-center mt-1" />
      </ScrollView>

      {confirmingSkip && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} className="items-center justify-center px-6">
          <Pressable
            className="active:opacity-60"
            onPress={() => setConfirmingSkip(false)}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" }}
          />
          <View className="w-full rounded-xl bg-white p-4" style={fieldStyle}>
            <Text className="text-[15px] font-semibold text-stone-900 mb-1.5">Skip {room.label}?</Text>
            <Text className="text-[12.5px] text-stone-500 mb-4">
              You sure you want to skip {room.label.toLowerCase()}? You can always add anything in it later from the Systems tab.
            </Text>
            <Pressable onPress={handleSkipRoom} className="w-full py-2.5 rounded-lg items-center mb-2 active:opacity-60" style={{ backgroundColor: PRIMARY }}>
              <Text className="text-[13.5px] font-semibold text-white">Yes, skip it</Text>
            </Pressable>
            <Pressable onPress={() => setConfirmingSkip(false)} className="w-full py-2.5 rounded-lg items-center active:opacity-60" style={fieldStyle}>
              <Text className="text-[13.5px] font-semibold text-stone-700">No, let&apos;s add it</Text>
            </Pressable>
          </View>
        </View>
      )}
    </>
  );
}
