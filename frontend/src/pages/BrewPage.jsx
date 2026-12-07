import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { api } from "@/api/client";
import BrewParams from "@/components/BrewParams";
import ConfirmDialog from "@/components/ConfirmDialog";
import InfusionEditor from "@/components/InfusionEditor";
import { KindGlyph } from "@/components/KindBadge";
import RatingPicker from "@/components/RatingPicker";
import { EmptyState, ErrorState, Loading } from "@/components/States";
import TastingFields from "@/components/TastingFields";
import TimerRing from "@/components/TimerRing";
import { useI18n } from "@/i18n/I18nProvider";
import { numeral } from "@/lib/constants";
import { formatDate, formatDuration } from "@/lib/format";
import { playGong, unlockAudio } from "@/lib/gong";
import { planFromSession, presetFor, suggestedSeconds } from "@/lib/presets";
import { EMPTY_TASTING, sessionPayload, validateParams } from "@/lib/session";
import { BREW_DRAFT_KEY, SOUND_KEY, loadJSON, removeKey, saveJSON } from "@/lib/storage";
import { initialTimer, progress, remainingSeconds, steepedSeconds, timerReducer } from "@/lib/timer";

const STEPS = ["setup", "steep", "taste"];

/** Apply the suggested parameters for the tea's kind and the chosen method. */
export function applyPreset(setup, kind) {
  const preset = presetFor(kind ?? "other", setup.method);
  return {
    setup: {
      ...setup,
      vessel: preset.vessel,
      leaf_grams: preset.leaf_grams,
      water_ml: preset.water_ml,
      water_temp_c: preset.water_temp_c,
    },
    plan: preset.steeps,
  };
}

export function newDraft(tea = null) {
  const base = {
    tea: tea?.id ?? null,
    teaName: tea?.name ?? "",
    method: "gongfu",
    vessel: "gaiwan",
    leaf_grams: 5,
    water_ml: 100,
    water_temp_c: 90,
    water_note: "",
  };
  const { setup, plan } = applyPreset(base, tea?.kind);
  return {
    step: "setup",
    setup,
    plan,
    customized: false,
    replayOf: null,
    infusions: [],
    timer: initialTimer(plan[0]),
    tasting: { ...EMPTY_TASTING },
  };
}

export function draftFromSession(session) {
  const { steeps, ...params } = planFromSession(session);
  const fallback = presetFor(session.tea_detail.kind, session.method).steeps;
  const plan = steeps.length ? steeps : fallback;
  return {
    ...newDraft(),
    setup: { ...params, teaName: session.tea_detail.name },
    plan,
    customized: true,
    replayOf: { id: session.id, brewed_at: session.brewed_at, rating: session.rating },
    timer: initialTimer(plan[0]),
  };
}

function Stepper({ step, onGo, canGo }) {
  const { t } = useI18n();
  return (
    <ol className="stepper">
      {STEPS.map((key, index) => {
        const current = key === step;
        const reachable = canGo(key);
        return (
          <li key={key} className={`stepper__item ${current ? "is-current" : ""}`} aria-current={current ? "step" : undefined}>
            <button type="button" onClick={() => onGo(key)} disabled={!reachable || current}>
              <span className="stepper__numeral" aria-hidden="true">
                {numeral(index + 1)}
              </span>
              {t(`brew.steps.${key}`)}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function SetupStep({ draft, teas, onChange, onStart, onDiscard }) {
  const { t, locale } = useI18n();
  const [errors, setErrors] = useState({});
  const tea = teas.find((item) => item.id === draft.setup.tea);
  const kind = tea?.kind ?? "other";

  const changeParams = (next) => {
    const teaChanged = next.tea !== draft.setup.tea;
    const methodChanged = next.method !== draft.setup.method;
    const numbersChanged = ["vessel", "leaf_grams", "water_ml", "water_temp_c"].some((f) => next[f] !== draft.setup[f]);
    const nextTea = teas.find((item) => item.id === next.tea);
    let setup = { ...next, teaName: nextTea?.name ?? "" };
    let { plan, customized } = draft;
    if (numbersChanged) customized = true;
    if ((teaChanged || methodChanged) && !customized) {
      ({ setup, plan } = applyPreset(setup, nextTea?.kind));
    } else if (methodChanged) {
      plan = presetFor(nextTea?.kind ?? "other", next.method).steeps;
    }
    onChange({ ...draft, setup, plan, customized, timer: initialTimer(plan[0]) });
  };

  const restore = () => {
    const { setup, plan } = applyPreset(draft.setup, kind);
    onChange({ ...draft, setup, plan, customized: false, replayOf: null, timer: initialTimer(plan[0]) });
  };

  const start = (event) => {
    event.preventDefault();
    const found = validateParams(draft.setup);
    if (Object.keys(found).length) {
      setErrors(Object.fromEntries(Object.entries(found).map(([k, v]) => [k, t(v)])));
      return;
    }
    unlockAudio();
    onStart();
  };

  return (
    <form className="card form brew-setup" onSubmit={start} noValidate>
      {draft.replayOf && (
        <p className="notice notice--replay">
          ↻ {t("brew.replaying", { date: formatDate(draft.replayOf.brewed_at, locale) })}
          {draft.replayOf.rating ? ` · ${t("common.outOf", { value: draft.replayOf.rating })}` : ""}
        </p>
      )}
      <BrewParams value={draft.setup} onChange={changeParams} teas={teas} errors={errors} />

      <div className="plan">
        <div className="plan__head">
          <span className="field__label">{t("brew.plan")}</span>
          <button type="button" className="link-btn" onClick={restore}>
            {t("brew.restorePreset")}
          </button>
        </div>
        <ol className="plan__chips">
          {draft.plan.map((seconds, index) => (
            <li key={index}>
              <span aria-hidden="true">{numeral(index + 1)}</span> {formatDuration(seconds)}
            </li>
          ))}
          <li className="plan__more" aria-hidden="true">
            …
          </li>
        </ol>
        <p className="field__hint">
          {!draft.customized && tea ? `${t("brew.suggested", { kind: t(`kinds.${kind}`), method: t(`methods.${draft.setup.method}`) })}. ` : ""}
          {t("brew.planHint")}
        </p>
      </div>

      <div className="form__actions">
        <button type="button" className="btn btn--ghost" onClick={onDiscard}>
          {t("brew.discard")}
        </button>
        <button type="submit" className="btn btn--seal btn--large">
          {t("brew.start")}
        </button>
      </div>
    </form>
  );
}

function SteepStep({ draft, onChange, onTimer, onNext, onFinish, onBack }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(() => loadJSON(SOUND_KEY, true) !== false);
  const { timer, infusions } = draft;
  const index = infusions.length + (timer.status === "finished" && timer.logged ? 0 : 1);

  useEffect(() => {
    if (timer.status !== "running") return undefined;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      onTimer({ type: "tick", now: current });
    };
    tick();
    const handle = window.setInterval(tick, 200);
    return () => window.clearInterval(handle);
  }, [timer.status, onTimer]);

  // When a steep ends, log it once and ring the gong if it ran to the end.
  useEffect(() => {
    if (timer.status !== "finished" || timer.logged) return;
    const seconds = steepedSeconds(timer, Date.now());
    const natural = seconds >= timer.target;
    if (natural && sound) playGong();
    onChange((d) =>
      d.timer.logged || d.timer.status !== "finished"
        ? d
        : { ...d, infusions: [...d.infusions, { seconds, rating: null, note: "" }], timer: { ...d.timer, logged: true } },
    );
  }, [timer, sound, onChange]);

  const primary = useCallback(() => {
    unlockAudio();
    const current = Date.now();
    if (timer.status === "running") onTimer({ type: "pause", now: current });
    else if (timer.status === "finished") onNext();
    else onTimer({ type: "start", now: current });
  }, [timer.status, onTimer, onNext]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select, button, a, [role='radio']")) return;
      event.preventDefault();
      primary();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primary]);

  const toggleSound = () => {
    setSound((on) => {
      saveJSON(SOUND_KEY, !on);
      return !on;
    });
  };

  const hints = {
    idle: t("brew.hintIdle"),
    running: t("brew.hintRunning"),
    paused: t("brew.hintPaused"),
    finished: t("brew.hintFinished"),
  };
  const primaryLabel = {
    idle: t("brew.pour"),
    running: t("brew.pause"),
    paused: t("brew.resume"),
    finished: t("brew.next"),
  }[timer.status];

  const setInfusion = (i, patch) =>
    onChange((d) => ({ ...d, infusions: d.infusions.map((item, n) => (n === i ? { ...item, ...patch } : item)) }));
  const removeInfusion = (i) => onChange((d) => ({ ...d, infusions: d.infusions.filter((_, n) => n !== i) }));
  const total = infusions.reduce((sum, i) => sum + Number(i.seconds || 0), 0);

  return (
    <div className="steep">
      <section className="card steep__timer">
        <p className="steep__tea">
          <KindGlyph kind={draft.kind} /> {draft.setup.teaName} · {draft.setup.water_temp_c}°C ·{" "}
          {Number(draft.setup.leaf_grams)} g / {draft.setup.water_ml} ml
        </p>
        <TimerRing
          // Once poured, show how long it actually steeped.
          remaining={timer.status === "finished" ? steepedSeconds(timer, now) : remainingSeconds(timer, now)}
          progress={timer.status === "finished" ? 1 : progress(timer, now)}
          status={timer.status}
          label={t("brew.infusion", { n: index })}
          hint={hints[timer.status]}
        />
        <div className="steep__adjust">
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => onTimer({ type: "adjust", delta: -5 })}
            disabled={timer.status !== "idle" || timer.target <= 5}
            aria-label={t("brew.shorter")}
          >
            {t("brew.minus")}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => onTimer({ type: "adjust", delta: 5 })}
            disabled={timer.status !== "idle"}
            aria-label={t("brew.longer")}
          >
            {t("brew.plus")}
          </button>
        </div>
        <div className="steep__controls">
          <button type="button" className={`btn btn--large ${timer.status === "running" ? "btn--ink" : "btn--seal"}`} onClick={primary}>
            {primaryLabel}
          </button>
          {(timer.status === "running" || timer.status === "paused") && (
            <button type="button" className="btn btn--ghost" onClick={() => onTimer({ type: "stop", now: Date.now() })}>
              {t("brew.pourNow")}
            </button>
          )}
        </div>
        <div className="steep__footer">
          <span className="muted kbd-hint">{t("brew.keyboard")}</span>
          <button type="button" className={`sound-toggle ${sound ? "is-on" : ""}`} onClick={toggleSound} aria-pressed={sound}>
            <span aria-hidden="true">{sound ? "♪" : "–"}</span> {sound ? t("brew.soundOn") : t("brew.soundOff")}
          </button>
        </div>
      </section>

      <section className="card steep__log">
        <h2 className="card__title">
          {t("brew.done")}
          {total > 0 && <span className="muted"> · {t("brew.totalTime", { time: formatDuration(total) })}</span>}
        </h2>
        {infusions.length === 0 ? (
          <p className="muted">{t("brew.noneYet")}</p>
        ) : (
          <ol className="steep__list">
            {infusions.map((infusion, i) => (
              <li key={i} className="steep__item">
                <span className="steep__numeral" aria-hidden="true">
                  {numeral(i + 1)}
                </span>
                <span className="steep__seconds">{formatDuration(infusion.seconds)}</span>
                <RatingPicker
                  compact
                  value={infusion.rating}
                  onChange={(rating) => setInfusion(i, { rating })}
                  label={`${t("brew.infusion", { n: i + 1 })} — ${t("fields.rating")}`}
                />
                <button type="button" className="icon-btn" onClick={() => removeInfusion(i)} aria-label={t("brew.removeInfusion", { n: i + 1 })}>
                  ×
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="form__actions">
          <button type="button" className="btn btn--ghost" onClick={onBack}>
            ← {t("brew.backToSetup")}
          </button>
          <button type="button" className="btn btn--ink" onClick={onFinish} disabled={timer.status === "running"}>
            {t("brew.finish")} →
          </button>
        </div>
      </section>
    </div>
  );
}

function TasteStep({ draft, onChange, onBack, onSave }) {
  const { t } = useI18n();
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await onSave();
    } catch (error) {
      const fieldErrors = error.fieldErrors ?? {};
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: error.message });
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={save} noValidate>
      <p className="steep__tea">
        <KindGlyph kind={draft.kind} /> {draft.setup.teaName}
      </p>
      <TastingFields value={draft.tasting} onChange={(tasting) => onChange((d) => ({ ...d, tasting }))} errors={errors} />
      <div className="field">
        <span className="field__label">{t("fields.infusions")}</span>
        <InfusionEditor value={draft.infusions} onChange={(infusions) => onChange((d) => ({ ...d, infusions }))} error={errors.infusions} />
      </div>
      {(errors.form || errors.tea || errors.leaf_grams || errors.water_ml || errors.water_temp_c) && (
        <p className="field__error" role="alert">
          {errors.form ?? errors.tea ?? errors.leaf_grams ?? errors.water_ml ?? errors.water_temp_c}
        </p>
      )}
      <div className="form__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          ← {t("brew.backToSteeping")}
        </button>
        <button type="submit" className="btn btn--seal btn--large" disabled={saving}>
          {saving ? t("common.saving") : t("brew.saveToJournal")}
        </button>
      </div>
    </form>
  );
}

export default function BrewPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [teas, setTeas] = useState(null);
  const [draft, setDraftState] = useState(null);
  const [error, setError] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const initialised = useRef(false);

  const setDraft = useCallback((update) => {
    setDraftState((current) => (typeof update === "function" ? update(current) : update));
  }, []);

  const onTimer = useCallback(
    (action) =>
      setDraftState((current) => {
        const timer = timerReducer(current.timer, action);
        return timer === current.timer ? current : { ...current, timer };
      }),
    [],
  );

  // Load teas, then decide where the draft comes from: a replay, a chosen tea or the saved draft.
  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    const fromId = searchParams.get("from");
    const teaId = searchParams.get("tea");
    (async () => {
      try {
        const teaList = await api.teas.list({ archived: "all" });
        setTeas(teaList);
        let next;
        if (fromId) next = draftFromSession(await api.sessions.get(fromId));
        else if (teaId) next = newDraft(teaList.find((tea) => String(tea.id) === teaId));
        else {
          // With a single tea on the shelf there is nothing to choose.
          const active = teaList.filter((tea) => !tea.archived);
          next = loadJSON(BREW_DRAFT_KEY) ?? newDraft(active.length === 1 ? active[0] : null);
        }
        setDraftState(next);
        if (fromId || teaId) setSearchParams({}, { replace: true });
      } catch (err) {
        setError(err);
      }
    })();
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (draft) saveJSON(BREW_DRAFT_KEY, draft);
  }, [draft]);

  const discard = () => {
    removeKey(BREW_DRAFT_KEY);
    setConfirmDiscard(false);
    setDraftState(newDraft());
  };

  const nextInfusion = useCallback(() => {
    setDraftState((d) => ({ ...d, timer: initialTimer(suggestedSeconds(d.plan, d.infusions.length)) }));
  }, []);

  if (error) return <ErrorState error={error} />;
  if (!teas || !draft) return <Loading />;

  const activeTeas = teas.filter((tea) => !tea.archived || tea.id === draft.setup.tea);
  if (activeTeas.length === 0) {
    return (
      <EmptyState
        glyph="棚"
        title={t("home.emptyShelfTitle")}
        action={
          <Link to="/teas/new" className="btn btn--ink">
            + {t("home.addTea")}
          </Link>
        }
      >
        {t("brew.noTeas")}
      </EmptyState>
    );
  }

  const kind = teas.find((tea) => tea.id === draft.setup.tea)?.kind ?? "other";
  const view = { ...draft, kind };
  const goTo = (step) => setDraft((d) => ({ ...d, step }));
  const canGo = (step) => step === "setup" || Boolean(draft.started);

  const startSteeping = () =>
    setDraft((d) => {
      const timer = d.timer.status === "idle" ? initialTimer(suggestedSeconds(d.plan, d.infusions.length)) : d.timer;
      return { ...d, step: "steep", started: true, timer };
    });

  const save = async () => {
    const saved = await api.sessions.create(sessionPayload({ params: draft.setup, tasting: draft.tasting, infusions: draft.infusions }));
    removeKey(BREW_DRAFT_KEY);
    navigate(`/sessions/${saved.id}`);
  };

  return (
    <div className="brew">
      <div className="brew__head">
        <h1 className="visually-hidden">{t("brew.title")}</h1>
        <Stepper step={draft.step} onGo={goTo} canGo={canGo} />
      </div>
      {draft.step === "setup" && (
        <SetupStep draft={view} teas={activeTeas} onChange={setDraft} onStart={startSteeping} onDiscard={() => setConfirmDiscard(true)} />
      )}
      {draft.step === "steep" && (
        <SteepStep
          draft={view}
          onChange={setDraft}
          onTimer={onTimer}
          onNext={nextInfusion}
          onFinish={() => goTo("taste")}
          onBack={() => goTo("setup")}
        />
      )}
      {draft.step === "taste" && <TasteStep draft={view} onChange={setDraft} onBack={() => goTo("steep")} onSave={save} />}
      <ConfirmDialog
        open={confirmDiscard}
        message={t("brew.discardConfirm")}
        confirmLabel={t("brew.discard")}
        onConfirm={discard}
        onCancel={() => setConfirmDiscard(false)}
      />
    </div>
  );
}
