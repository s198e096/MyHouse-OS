// The page GitHub issues and confirmation emails link to for a support
// message's photos: support-photos.html?id=<support_messages.id>.
//
// Nothing here decides who may see what. The message and each photo are
// requested as the signed-in user, and the database policies in migration
// 0042 refuse anyone but the sender and admins.
import { supabase } from "./lib/supabase.js";
import { storedPhotoPath } from "./lib/manual-links.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const id = new URLSearchParams(window.location.search).get("id") || "";

const $ = (elementId) => document.getElementById(elementId);

function setStatus(text) {
  $("status").textContent = text;
  $("status").hidden = !text;
}

function showSignIn() {
  setStatus("");
  $("message-view").hidden = true;
  $("account").hidden = true;
  $("signin-form").hidden = false;
}

async function loadPhoto(url, number) {
  const path = storedPhotoPath(url);
  const { data, error } = path ? await supabase.storage.from("photos").download(path) : {};
  if (error || !data) {
    const note = document.createElement("p");
    note.className = "error";
    note.textContent = `Photo ${number} couldn't be loaded. It may have been deleted.`;
    return note;
  }
  const img = document.createElement("img");
  img.alt = `Photo ${number}`;
  img.src = URL.createObjectURL(data);
  return img;
}

async function showMessage(session) {
  $("signin-form").hidden = true;
  $("signed-in-as").textContent = `Signed in as ${session.user.email}`;
  $("account").hidden = false;

  if (!UUID.test(id)) {
    setStatus("This link is incomplete. Open it again from the issue or email.");
    return;
  }
  setStatus("Loading…");
  const { data, error } = await supabase
    .from("support_messages")
    .select("type, message, photo_urls, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    setStatus("Couldn't load this message. Please try again.");
    return;
  }
  if (!data) {
    // Refused and missing look the same on purpose.
    setStatus("You don't have access to this message, or it no longer exists.");
    return;
  }

  const photos = await Promise.all(data.photo_urls.map((url, i) => loadPhoto(url, i + 1)));
  $("sent").textContent = `${data.type === "bug" ? "Bug report" : "Feedback"} · ${new Date(data.created_at).toLocaleString()}`;
  $("message").textContent = data.message;
  $("photos").replaceChildren(...photos);
  setStatus("");
  $("message-view").hidden = false;
}

$("signin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("signin-button").disabled = true;
  $("signin-error").hidden = true;
  const { data, error } = await supabase.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value,
  });
  $("signin-button").disabled = false;
  if (error) {
    $("signin-error").textContent = error.message;
    $("signin-error").hidden = false;
    return;
  }
  $("password").value = "";
  await showMessage(data.session);
});

$("signout").addEventListener("click", async () => {
  // Only this browser: the default would sign the person out on their phone too.
  await supabase.auth.signOut({ scope: "local" });
  $("photos").replaceChildren();
  $("message").textContent = "";
  showSignIn();
});

supabase.auth.getSession().then(({ data: { session } }) => (session ? showMessage(session) : showSignIn()));
