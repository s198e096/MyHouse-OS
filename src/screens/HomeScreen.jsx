import { useRef, useState } from "react";
import { ListChecks, AlertTriangle, Receipt, ArrowUpCircle, FileText, Wrench, Clock, CheckCircle2, Sparkles, Send, SquarePen, Info } from "lucide-react";
import { PRIMARY, STATUS_COLOR, STATUS_BG, systemName } from "../lib/constants.js";
import { CURRENT_YEAR, CURRENT_MONTH, TODAY, daysUntil, money } from "../lib/forecast.js";
import { fmtPropertyName } from "../lib/address-format.js";
import { warrantyState } from "../lib/warranty-status.js";
import Avatar from "../components/Avatar.jsx";
import AnchoredMenu from "../components/AnchoredMenu.jsx";
import { useFocusTrap } from "../lib/useFocusTrap.js";

// Grouped so the menu reads as two short lists instead of one flat run of
// five - "Request service" sits apart below since it's not live yet.
const HOME_ACTION_GROUPS = [
  {
    label: "Report",
    items: [
      { value: "problem", label: "Report a problem", description: "Something wrong with a system", icon: AlertTriangle },
      { value: "expense", label: "Report an expense", description: "Log what you spent", icon: Receipt },
    ],
  },
  {
    label: "Generate",
    items: [
      { value: "upgrade", label: "Upgrade a system", description: "Replace or improve a system", icon: ArrowUpCircle },
      { value: "report", label: "House Report", description: "Generate a full report", icon: FileText },
    ],
  },
];

const HOME_ACTION_COMING_SOON = { value: "request-service", label: "Request service", description: "Get bids from local pros", icon: Wrench };

// Home-flavored fallbacks for the Ask AI banner's suggestion chips, in the
// same voice as AskAssistantScreen's own EXAMPLE_QUESTIONS, used only to top
// up the list when there isn't enough real data to fill it.
const HOME_ASK_FALLBACKS = [
  "What maintenance is coming up?",
  "What's my home's estimated value?",
  "How much have I spent this year?",
];

// Favors real rows over generic copy: an overdue task or a warranty gap on
// an actual system makes a more convincing "it already knows my home" first
// impression than a placeholder question would.
function buildAskSuggestions(overdueTasks, attentionSystems) {
  const picks = [];
  if (overdueTasks[0]) picks.push(`Why is "${overdueTasks[0].title}" overdue?`);
  if (attentionSystems[0]) picks.push(`Is my ${systemName(attentionSystems[0])} still under warranty?`);
  for (const q of HOME_ASK_FALLBACKS) {
    if (picks.length >= 3) break;
    if (!picks.includes(q)) picks.push(q);
  }
  return picks.slice(0, 3);
}

// The flagship entry point: a standing invitation to ask, not one option
// among several in a menu. Mirrors AskAssistantScreen's own empty-state
// voice (Sparkles, yellow suggestion chips) so Home previews exactly what
// opening the assistant will feel like.
function AskHomeBanner({ suggestions, onAsk, onOpen, onStartNew }) {
  const [value, setValue] = useState("");

  function submit(text) {
    const q = (text ?? value).trim();
    if (!q) return;
    setValue("");
    onAsk(q);
  }

  function startNew() {
    const draft = value.trim();
    setValue("");
    onStartNew(draft || undefined);
  }

  return (
    <div className="binder-ask-ai">
      <span className="binder-tab binder-tab-ai">Ask your home</span>
      <button type="button" onClick={onOpen} className="binder-ask-ai-head" title="Open the assistant, including past conversations">
        <span className="binder-ask-ai-icon">
          <Sparkles size={18} color={PRIMARY} />
        </span>
        <div className="min-w-0">
          <div className="binder-ask-ai-title">What do you want to know?</div>
          <div className="binder-ask-ai-sub">I can see your systems, tasks, and costs — ask me anything.</div>
        </div>
      </button>
      <div className="binder-ask-ai-row">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          placeholder="Ask anything about your home..."
          aria-label="Ask your home"
          className="binder-ask-ai-input"
        />
        <button
          type="button"
          onClick={startNew}
          className="binder-ask-ai-newchat"
          aria-label="Start a new chat instead"
          title="Start a new chat instead"
        >
          <SquarePen size={15} color={PRIMARY} />
        </button>
        <button onClick={() => submit()} disabled={!value.trim()} className="binder-ask-ai-send" aria-label="Send">
          <Send size={16} color="#fff" />
        </button>
      </div>
      {suggestions.length > 0 && (
        <div className="binder-ask-ai-chips">
          {suggestions.map((q) => (
            <button key={q} title={q} onClick={() => submit(q)} className="binder-ask-ai-chip">
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const TASK_MENU_OPTIONS = [
  { value: "complete", label: "Complete task" },
  { value: "edit", label: "Edit task" },
  { value: "delete", label: "Delete task" },
];

function filedSince(memberSince) {
  if (!memberSince) return null;
  return new Date(memberSince).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

// The cover sheet of the binder: the property's own summary page. Carries
// the one big number the rest of the dashboard exists to support.
function PropertySummary({ profile, estimatedValue, overdueCount, systemsCount, onOpenHouseDetails }) {
  const [showValueInfo, setShowValueInfo] = useState(false);
  const since = filedSince(profile.memberSince);
  const greeting = overdueCount > 0 ? "Your home needs some attention" : "Your home is in great shape";
  // A name that's too short to be a real nickname (stray test data, a typo)
  // reads as broken sitting this large - the same falsy-only guard already
  // used for a blank name.
  const displayName = fmtPropertyName(profile.propertyName);
  const addr = displayName && displayName.length >= 3 ? displayName : "Your home";
  const valueSourceText =
    profile.propertyValueSource === "RentCast" ? "an automatic RentCast estimate"
    : profile.propertyValueSource === "Manual" ? "the value you entered"
    : null;
  return (
    <div className="binder-cover">
      <div className="binder-cover-main">
        <div className="binder-cover-addr">{addr}</div>
        <div className="binder-cover-meta">
          {[since && `On file since ${since}`, `${systemsCount} system${systemsCount === 1 ? "" : "s"} tracked`].filter(Boolean).join(" · ")}
        </div>
        <div className="binder-cover-greeting">{greeting}</div>
      </div>
      {estimatedValue != null && (
        <div className="binder-cover-value">
          <div className="binder-cover-num">{money(estimatedValue)}</div>
          <button
            type="button"
            onClick={() => setShowValueInfo((v) => !v)}
            className="binder-cover-lbl-btn"
            aria-expanded={showValueInfo}
          >
            Estimated home value <Info size={12} />
          </button>
          <div className={`binder-cover-value-info-wrap${showValueInfo ? " open" : ""}`}>
            <div className="binder-cover-value-info">
              {valueSourceText ? `Based on ${valueSourceText}, ` : "Your home's logged value, "}
              plus the estimated replacement cost of every system you're tracking — not an appraisal.{" "}
              <button type="button" onClick={onOpenHouseDetails} className="binder-cover-value-link">
                Review your home's details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BinderCard({ tab, tone, title, count, empty, children }) {
  return (
    <div className="binder-card">
      <span className={`binder-tab binder-tab-${tone}`}>{tab}</span>
      <div className="binder-card-head">
        <span>{title}</span>
        {count != null && <span className="binder-card-count">{count}</span>}
      </div>
      {empty ? <div className="binder-empty">{empty}</div> : children}
    </div>
  );
}

function TaskLine({ task: t, sys, onComplete, onPress, overdue }) {
  const days = overdue ? Math.abs(daysUntil(t.dueDate)) : null;
  return (
    <div className="binder-row">
      <button
        onClick={(e) => { e.stopPropagation(); onComplete(t); }}
        aria-label="Mark complete"
        className="binder-row-check"
      >
        <CheckCircle2 size={16} color={STATUS_COLOR.green} />
      </button>
      <button onClick={(e) => onPress(t, e.currentTarget)} className="binder-row-body">
        <div className="binder-row-title">{t.title}</div>
        <div className="binder-row-sub">{sys ? systemName(sys) : (t.duration || t.difficulty || "")}</div>
      </button>
      {overdue ? (
        <span className="binder-pill" style={{ color: STATUS_COLOR.red, background: STATUS_BG.red }}>{days}d overdue</span>
      ) : (
        <span className="binder-row-meta"><Clock size={11} />{t.duration || "soon"}</span>
      )}
    </div>
  );
}

function SystemAttentionLine({ sys, onSelect }) {
  return (
    <button onClick={() => onSelect(sys)} className="binder-row binder-row-button">
      <div className="binder-row-body" style={{ paddingLeft: 0 }}>
        <div className="binder-row-title">{systemName(sys)}</div>
        <div className="binder-row-sub">Warranty expired</div>
      </div>
      <span className="binder-pill" style={{ color: STATUS_COLOR.yellow, background: STATUS_BG.yellow }}>Expired</span>
    </button>
  );
}

function CostLine({ expense, sys }) {
  return (
    <div className="binder-row">
      <div className="binder-row-body" style={{ paddingLeft: 0 }}>
        <div className="binder-row-title">{expense.note || expense.category}</div>
        <div className="binder-row-sub">{sys ? systemName(sys) : expense.category} &middot; {new Date(`${expense.date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>
      </div>
      <span className="binder-row-meta">{money(expense.amount)}</span>
    </div>
  );
}

export default function HomeScreen({ upcomingTasks, systemById, systems, tasks, warranties, expenses, profile, onOpenAccount, onOpenAssistant, onOpenHouseDetails, onNavigate, onCompleteTask, onEditTask, onDeleteTask, onSelectSystem }) {
  const actionsBtnRef = useRef(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [requestServiceOpen, setRequestServiceOpen] = useState(false);
  const requestServiceRef = useRef(null);
  const closeRequestService = () => setRequestServiceOpen(false);
  useFocusTrap(requestServiceOpen, closeRequestService, requestServiceRef);
  const [taskMenu, setTaskMenu] = useState(null); // { task, anchorEl } | null
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(false);

  function closeTaskMenu() {
    setTaskMenu(null);
    setConfirmDeleteTask(false);
  }

  function handleAction(value) {
    setActionsOpen(false);
    if (value === "expense") onNavigate("expense");
    else if (value === "upgrade") onNavigate("upgrade");
    else if (value === "report") onNavigate("report");
    else if (value === "request-service") setRequestServiceOpen(true);
    else if (value === "problem") onNavigate("problem");
  }

  // No `startNew` here: this continues whatever conversation was last
  // active (see chat-context.jsx's default) instead of forking a new one
  // for every question asked from Home. "Start a new chat instead" (next
  // to the input) is the explicit escape hatch when a fresh thread really
  // is what's wanted.
  function handleAsk(question, suggestedQuestions) {
    onOpenAssistant({ initialInput: question, autoSend: true, suggestedQuestions });
  }

  function handleStartNew(draft, suggestedQuestions) {
    onOpenAssistant({ startNew: true, initialInput: draft, suggestedQuestions });
  }

  function handleTaskMenuSelect(value) {
    const t = taskMenu?.task;
    if (!t) return closeTaskMenu();
    if (value === "delete") {
      setConfirmDeleteTask(true);
      return;
    }
    closeTaskMenu();
    if (value === "complete") onCompleteTask(t);
    else onEditTask(t);
  }

  function confirmDeleteTaskNow() {
    const t = taskMenu?.task;
    closeTaskMenu();
    if (t) onDeleteTask(t.id);
  }

  const activeSystems = systems.filter((s) => !s.archived);
  const overdueCount = tasks.filter((t) => !t.completed && daysUntil(t.dueDate) < 0).length;
  const isThisMonth = (dueDate) => {
    const d = new Date(`${dueDate}T00:00:00`);
    return d.getFullYear() === CURRENT_YEAR && d.getMonth() === CURRENT_MONTH;
  };
  const thisMonthTasks = upcomingTasks.filter((t) => isThisMonth(t.dueDate) && daysUntil(t.dueDate) >= 0);
  const overdueTasks = upcomingTasks.filter((t) => daysUntil(t.dueDate) < 0);
  const dueList = [...overdueTasks, ...thisMonthTasks].slice(0, 4);

  const systemsValue = activeSystems.reduce((s, sys) => s + (sys.replacementCost || 0), 0);
  const estimatedValue = profile.propertyValue != null ? profile.propertyValue + systemsValue : null;

  const todayKey = TODAY.toISOString().slice(0, 10);
  const attentionSystems = activeSystems
    .filter((s) => warrantyState(s, (warranties || []).filter((w) => w.systemId === s.id), todayKey).status === "expired")
    .slice(0, 4);

  const recentExpenses = (expenses || [])
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 4);
  const recentTotal = recentExpenses.reduce((s, e) => s + e.amount, 0);
  const askSuggestions = buildAskSuggestions(overdueTasks, attentionSystems);

  return (
    <div className="binder-home">
      <div className="binder-topbar">
        <div className="binder-topbar-title">Home</div>
        <div className="binder-topbar-actions">
          <button ref={actionsBtnRef} onClick={() => setActionsOpen(true)} className="binder-ask-btn">
            <ListChecks size={14} />
            More actions
          </button>
          <button onClick={onOpenAccount} aria-label="Account"><Avatar profile={profile} size={34} /></button>
        </div>
      </div>

      <AskHomeBanner
        suggestions={askSuggestions}
        onAsk={(q) => handleAsk(q, askSuggestions)}
        onOpen={() => onOpenAssistant({ suggestedQuestions: askSuggestions })}
        onStartNew={(draft) => handleStartNew(draft, askSuggestions)}
      />

      <PropertySummary profile={profile} estimatedValue={estimatedValue} overdueCount={overdueCount} systemsCount={activeSystems.length} onOpenHouseDetails={onOpenHouseDetails} />

      <div className="binder-grid">
        <BinderCard
          tab="Tasks"
          tone="tasks"
          title="Upcoming & overdue"
          count={`${dueList.length} due`}
          empty={dueList.length === 0 ? "Nothing due — nice work." : null}
        >
          <div className="binder-list">
            {dueList.map((t) => (
              <TaskLine
                key={t.id}
                task={t}
                sys={systemById(t.systemId)}
                onComplete={onCompleteTask}
                onPress={(task, anchorEl) => setTaskMenu({ task, anchorEl })}
                overdue={daysUntil(t.dueDate) < 0}
              />
            ))}
          </div>
          <button className="binder-card-link" onClick={() => onNavigate("tasks")}>View all tasks</button>
        </BinderCard>

        <BinderCard
          tab="Systems"
          tone="systems"
          title="Warranty expired"
          count={`${attentionSystems.length} expired`}
          empty={attentionSystems.length === 0 ? "All systems are within warranty." : null}
        >
          <div className="binder-list">
            {attentionSystems.map((s) => (
              <SystemAttentionLine key={s.id} sys={s} onSelect={(sys) => { onNavigate("systems"); onSelectSystem && onSelectSystem(sys); }} />
            ))}
          </div>
          <button className="binder-card-link" onClick={() => onNavigate("systems")}>View all systems</button>
        </BinderCard>

        <BinderCard
          tab="Costs"
          tone="costs"
          title="Recent costs"
          count={recentExpenses.length ? money(recentTotal) : null}
          empty={recentExpenses.length === 0 ? "No costs logged yet." : null}
        >
          <div className="binder-list">
            {recentExpenses.map((e) => (
              <CostLine key={e.id} expense={e} sys={e.systemId ? systemById(e.systemId) : null} />
            ))}
          </div>
          <button className="binder-card-link" onClick={() => onNavigate("costs")}>View all costs</button>
        </BinderCard>
      </div>

      <AnchoredMenu
        open={actionsOpen}
        anchorEl={actionsBtnRef.current}
        align="end"
        width={300}
        label="More actions"
        onClose={() => setActionsOpen(false)}
      >
        {HOME_ACTION_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="anchored-menu-group-label">{group.label}</div>
            {group.items.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.value}
                  role="menuitem"
                  onClick={() => handleAction(a.value)}
                  className="anchored-menu-item"
                >
                  {Icon && (
                    <span className="anchored-menu-icon">
                      <Icon size={17} color={PRIMARY} />
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <div className="anchored-menu-label">{a.label}</div>
                    <div className="anchored-menu-desc">{a.description}</div>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        <div className="anchored-menu-divider" />
        <button
          role="menuitem"
          onClick={() => handleAction(HOME_ACTION_COMING_SOON.value)}
          className="anchored-menu-item"
        >
          <span className="anchored-menu-icon">
            <HOME_ACTION_COMING_SOON.icon size={17} color={PRIMARY} />
          </span>
          <span className="flex-1 min-w-0">
            <div className="anchored-menu-label-row">
              <div className="anchored-menu-label">{HOME_ACTION_COMING_SOON.label}</div>
              <span className="anchored-menu-badge">Soon</span>
            </div>
            <div className="anchored-menu-desc">{HOME_ACTION_COMING_SOON.description}</div>
          </span>
        </button>
      </AnchoredMenu>

      <AnchoredMenu
        open={!!taskMenu}
        anchorEl={taskMenu?.anchorEl || null}
        align="start"
        width={confirmDeleteTask ? 230 : 190}
        label={taskMenu?.task?.title || "Task"}
        onClose={closeTaskMenu}
      >
        {confirmDeleteTask ? (
          <div className="anchored-menu-confirm">
            <div className="anchored-menu-confirm-text">Delete this task?</div>
            <div className="anchored-menu-confirm-actions">
              <button onClick={confirmDeleteTaskNow} className="anchored-menu-confirm-delete">Delete</button>
              <button onClick={() => setConfirmDeleteTask(false)} className="anchored-menu-confirm-cancel">Cancel</button>
            </div>
          </div>
        ) : (
          TASK_MENU_OPTIONS.map((o) => (
            <button key={o.value} role="menuitem" onClick={() => handleTaskMenuSelect(o.value)} className="anchored-menu-item">
              <span className="anchored-menu-label">{o.label}</span>
            </button>
          ))
        )}
      </AnchoredMenu>

      {requestServiceOpen && (
        <div
          className="fixed inset-0 flex items-center justify-center px-7"
          style={{ background: "rgba(22,36,15,0.35)", zIndex: 50 }}
          onClick={closeRequestService}
        >
          <div
            ref={requestServiceRef}
            role="dialog"
            aria-modal="true"
            aria-label="Request service"
            tabIndex={-1}
            className="bg-white rounded-2xl p-4 w-full"
            style={{ maxWidth: 360 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[17px] font-semibold text-stone-900 mb-2">Request service — coming soon</div>
            <div className="text-[14.5px] text-stone-600 mb-4" style={{ lineHeight: 1.6 }}>
              Soon you&apos;ll be able to request service right from the app: for a specific task or system, or by
              snapping a photo of something broken — or just something you&apos;d like worked on — to get bids from
              nearby handymen, technicians, and contractors.
            </div>
            <button onClick={closeRequestService} className="btn-primary-dark w-full py-2.5 rounded-lg text-center text-white text-[15px] font-semibold">
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
