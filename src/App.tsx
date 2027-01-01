import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Heart,
  ListChecks,
  Music,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { EPISODES } from './game/episodes';
import { PrankGameEngine } from './game/engine';
import { ROOM_LABELS, type HudSnapshot } from './game/types';

const ARTEM_PHOTO = '/assets/aistudio/Image_January_1__2027_at_7_56_PM_f6643ac1';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function ArtemPortrait({ sizeClass }: { sizeClass: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`${sizeClass} relative shrink-0 overflow-hidden rounded-xl border-2 border-[#f5c451] bg-[#3b4e5c] shadow-md`}
    >
      {failed ? (
        <div className="flex h-full w-full items-center justify-center font-display font-bold text-[#fde68a]">
          А
        </div>
      ) : (
        <img
          src={ARTEM_PHOTO}
          alt="Артем"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      )}
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrankGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [selectedEp, setSelectedEp] = useState<number>(1);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [tasksOpen, setTasksOpen] = useState<boolean>(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new PrankGameEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const angerPct = hud ? Math.min(100, Math.round((hud.anger / hud.angerTarget) * 100)) : 0;
  const activePrompt = hud?.hoveredPrompt.visible ? hud.hoveredPrompt : hud?.nearbyPrompt;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1e1612] text-[#fdf6ec]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* === WORLD-SPACE PROJECTED OVERLAYS (during play) === */}
      {hud?.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {/* Natasha's Thought / Reaction Bubble */}
          {hud.natashaBubble.visible && (
            <div
              className={`absolute flex max-w-[210px] flex-col items-center rounded-2xl border-2 px-3 py-1.5 shadow-lg ${
                hud.natashaBubble.mode === 'alert'
                  ? 'animate-alert-pop border-[#fecaca] bg-[#991b1b] text-white'
                  : hud.natashaBubble.mode === 'prank'
                  ? 'border-[#fde047] bg-[#c2410c] text-[#fef9c3]'
                  : 'border-[#4b3525] bg-[#fff8ec] text-[#2a1c12]'
              }`}
              style={{
                left: hud.natashaBubble.x,
                top: hud.natashaBubble.y,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap">
                <span aria-hidden="true">{hud.natashaBubble.activityIcon}</span>
                <span>{hud.natashaBubble.label}</span>
              </div>
              {hud.natashaBubble.mode === 'patrol' && hud.natashaBubble.progress > 0 && (
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#e6d5bc]">
                  <div
                    className="h-full bg-[#d97706]"
                    style={{ width: `${Math.round(hud.natashaBubble.progress * 100)}%` }}
                  />
                </div>
              )}
              <div
                className={`absolute -bottom-1.5 h-3 w-3 rotate-45 border-r-2 border-b-2 ${
                  hud.natashaBubble.mode === 'alert'
                    ? 'border-[#fecaca] bg-[#991b1b]'
                    : hud.natashaBubble.mode === 'prank'
                    ? 'border-[#fde047] bg-[#c2410c]'
                    : 'border-[#4b3525] bg-[#fff8ec]'
                }`}
              />
            </div>
          )}

          {/* Hover / Proximity Object Prompt */}
          {activePrompt?.visible && (
            <div
              className={`absolute rounded-xl border px-3 py-1.5 shadow-lg ${
                activePrompt.canUse
                  ? 'border-[#f5c451] bg-[#241913] text-[#fdf6ec]'
                  : 'border-[#6e4f3a] bg-[#241913]/95 text-[#d6bfa7]'
              }`}
              style={{
                left: activePrompt.x,
                top: activePrompt.y,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="text-[11px] font-bold text-[#f5c451] whitespace-nowrap">
                {activePrompt.title}
              </div>
              <div className="flex items-center gap-2 text-xs font-bold whitespace-nowrap">
                <span>{activePrompt.action}</span>
                <span className="font-mono-num text-[10px] text-[#cbb39c]">
                  [{activePrompt.keyHint}]
                </span>
              </div>
            </div>
          )}

          {/* Floating Slapstick Score Texts */}
          {hud.floatingTexts.map((ft) => (
            <div
              key={ft.id}
              className="animate-float-up absolute text-center"
              style={{ left: ft.x, top: ft.y }}
            >
              <div
                className="font-display text-xl font-black tracking-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)] whitespace-nowrap"
                style={{ color: ft.color }}
              >
                {ft.text}
              </div>
              {ft.subtext && (
                <div className="text-xs font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
                  {ft.subtext}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* === IN-GAME TOP HUD (compact, solid warm wood, zero backdrop-blur) === */}
      {hud && hud.phase !== 'title' && (
        <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 pt-3">
          {/* Left: Artem Portrait + Lives + Room */}
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#5a3f2c] bg-[#241913]/95 px-3 py-2 shadow-lg">
            <ArtemPortrait sizeClass="h-11 w-11" />
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f5c451] whitespace-nowrap">
                <span>Артем</span>
                <span aria-hidden="true" className="text-[#6d4f3a]">·</span>
                <span className="text-[#e7d3be]">{ROOM_LABELS[hud.artemRoom]}</span>
              </div>
              <div className="mt-1 flex items-center gap-1" aria-label={`Життя: ${hud.lives}`}>
                {Array.from({ length: hud.maxLives }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-4 w-4 ${
                      i < hud.lives ? 'fill-[#ef4444] text-[#ef4444]' : 'text-[#5b4130]'
                    }`}
                  />
                ))}
                {hud.isHidden && (
                  <span className="ml-2 flex items-center gap-1 text-[11px] font-bold text-[#7dd3fc]">
                    <EyeOff className="h-3.5 w-3.5" />У шафі
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Score, Pranks, Timer */}
          <div className="pointer-events-auto hidden items-center gap-5 rounded-2xl border border-[#5a3f2c] bg-[#241913]/95 px-5 py-2 shadow-lg md:flex">
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-semibold text-[#c9b29a]">Пранки</span>
              <span className="font-mono-num text-base font-bold text-[#fdf6ec]">
                {hud.pranksDone} / {hud.pranksTotal}
              </span>
            </div>
            <div className="h-7 w-px bg-[#4a3324]" />
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-semibold text-[#c9b29a]">Таймер</span>
              <span
                className={`font-mono-num text-base font-bold ${
                  hud.timeLeft < 30 ? 'text-[#fb7185]' : 'text-[#fde68a]'
                }`}
              >
                {formatClock(hud.timeLeft)}
              </span>
            </div>
            <div className="h-7 w-px bg-[#4a3324]" />
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-semibold text-[#c9b29a]">
                {hud.combo > 1 ? `Бали · x${hud.combo}` : 'Бали'}
              </span>
              <span className="font-mono-num text-base font-bold text-[#86efac]">
                {hud.score}
              </span>
            </div>
          </div>

          {/* Right: Natasha Anger Meter + Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-[#5a3f2c] bg-[#241913]/95 px-3 py-2 shadow-lg">
            <div className="hidden w-32 flex-col sm:flex">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-[#f5c451] whitespace-nowrap">Гнів Наташі</span>
                <span className="font-mono-num text-[#e7d3be]">{angerPct}%</span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#3b2a1f]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${angerPct}%`,
                    background:
                      angerPct > 65 ? '#ef4444' : angerPct > 35 ? '#f97316' : '#f59e0b',
                  }}
                />
              </div>
            </div>

            <div className="mx-1 hidden h-7 w-px bg-[#4a3324] sm:block" />

            <button
              onClick={() => engineRef.current?.toggleCameraMode()}
              title="Змінити камеру (C)"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#5a3f2c] bg-[#33241b] text-[#f4e5d2] transition-colors hover:bg-[#473326]"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              onClick={() => engineRef.current?.toggleMusic()}
              title={hud.musicMuted ? 'Увімкнути музику' : 'Вимкнути музику'}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                hud.musicMuted
                  ? 'border-[#4a3425] bg-[#211711] text-[#8d745f]'
                  : 'border-[#5a3f2c] bg-[#33241b] text-[#f5c451] hover:bg-[#473326]'
              }`}
            >
              <Music className="h-4 w-4" />
            </button>
            <button
              onClick={() => engineRef.current?.toggleMute()}
              title={hud.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#5a3f2c] bg-[#33241b] text-[#f4e5d2] transition-colors hover:bg-[#473326]"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={() => engineRef.current?.togglePause()}
              title="Пауза (Esc)"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#5a3f2c] bg-[#33241b] text-[#f4e5d2] transition-colors hover:bg-[#473326]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* === COLLAPSIBLE BOTTOM CONTROL DOCK (Inventory + Pranks Toggle) === */}
      {hud && hud.phase === 'playing' && (
        <div
          className="fixed bottom-3 left-1/2 z-20 flex w-full max-w-[min(860px,94vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200"
          style={{ transform: `translate(-50%, ${dockOpen ? '0px' : 'calc(100% - 34px)'})` }}
        >
          {/* Toggle Tab */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDockOpen((v) => !v)}
              className="flex cursor-pointer items-center gap-1.5 rounded-t-xl border border-b-0 border-[#5a3f2c] bg-[#241913]/95 px-3 py-1 text-xs font-bold text-[#e7d3be] hover:text-[#fde68a]"
            >
              {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              <span>{dockOpen ? 'Приховати панель' : 'Показати панель'}</span>
            </button>
          </div>

          {/* Main Dock Bar */}
          <div className="relative w-full rounded-2xl border border-[#5a3f2c] bg-[#241913]/95 px-4 py-2.5 shadow-2xl">
            {/* Expandable Prank Checklist Drawer */}
            {tasksOpen && (
              <div className="mb-3 max-h-52 overflow-y-auto rounded-xl border border-[#4d3626] bg-[#1a120d] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#f5c451]">
                    Завдання — {hud.episodeTitle}
                  </span>
                  <button
                    onClick={() => setTasksOpen(false)}
                    className="cursor-pointer text-[#cbb39c] hover:text-white"
                    aria-label="Закрити список"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {hud.pranksList.map((pr) => (
                    <div
                      key={pr.id}
                      className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        pr.state === 'done'
                          ? 'border-[#3f6212] bg-[#1a2e05] text-[#bef264]'
                          : pr.state === 'armed'
                          ? 'border-[#c2410c] bg-[#431407] text-[#fed7aa]'
                          : 'border-[#443022] bg-[#261a13] text-[#f3e6d6]'
                      }`}
                    >
                      <span className="mt-0.5 shrink-0 font-bold">
                        {pr.state === 'done' ? <Check className="h-3.5 w-3.5" /> : pr.state === 'armed' ? '!' : '·'}
                      </span>
                      <div>
                        <div className={`font-bold ${pr.state === 'done' ? 'line-through opacity-80' : ''}`}>
                          {pr.title}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug opacity-80">{pr.hint}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* 4 Inventory Slots */}
              <div className="flex items-center gap-2">
                <span className="mr-1 hidden text-xs font-bold text-[#c9b29a] sm:inline">
                  Кишеня:
                </span>
                {[0, 1, 2, 3].map((idx) => {
                  const item = hud.inventory[idx];
                  const isSel = item && hud.selectedItem === item.id;
                  return (
                    <button
                      key={idx}
                      onClick={() => item && engineRef.current?.selectItem(item.id)}
                      disabled={!item}
                      className={`flex h-12 min-w-[68px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 transition-colors disabled:cursor-default ${
                        isSel
                          ? 'border-[#f5c451] bg-[#473322] text-[#fff8eb]'
                          : item
                          ? 'border-[#5a3f2c] bg-[#33241b] text-[#f4e5d2] hover:border-[#d4a348]'
                          : 'border-[#3d2b1f] bg-[#1a120d] text-[#6d523f]'
                      }`}
                      title={item ? item.name : 'Порожній слот'}
                    >
                      {item ? (
                        <>
                          <span className="text-lg" aria-hidden="true">{item.icon}</span>
                          <span className="hidden text-[11px] font-bold sm:inline">
                            {item.name.split(' ')[0]}
                          </span>
                        </>
                      ) : (
                        <span className="font-mono-num text-xs">{idx + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right controls inside dock */}
              <div className="flex items-center gap-3">
                <span className="hidden text-[11px] text-[#cbb39c] lg:inline">
                  Клік або WASD · E — дія · Сходи по центру
                </span>
                {hud.isHidden && (
                  <button
                    onClick={() => engineRef.current?.exitHideIfHidden()}
                    className="cursor-pointer rounded-xl bg-[#0284c7] px-3 py-2 text-xs font-bold text-white hover:bg-[#0369a1] whitespace-nowrap"
                  >
                    Вийти з шафи
                  </button>
                )}
                <button
                  onClick={() => setTasksOpen((v) => !v)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    tasksOpen
                      ? 'border-[#f5c451] bg-[#f5c451] text-[#1e150e]'
                      : 'border-[#5a3f2c] bg-[#33241b] text-[#fde68a] hover:bg-[#473326]'
                  }`}
                >
                  <ListChecks className="h-4 w-4" />
                  <span>Пранки ({hud.pranksDone}/{hud.pranksTotal})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === LIVE TITLE SCREEN OVERLAY === */}
      {hud?.phase === 'title' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#18100b]/52 p-4">
          <div className="w-full max-w-xl rounded-3xl border-2 border-[#6e4c34] bg-[#241913]/96 p-6 shadow-2xl sm:p-7">
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <ArtemPortrait sizeClass="h-24 w-24 sm:h-28 sm:w-28" />
              <div className="text-center sm:text-left">
                <p className="text-xs font-bold text-[#f5c451]">
                  3D-комедія · Артем проти баби Наташі
                </p>
                <h1 className="font-display mt-1 text-3xl font-black tracking-tight text-[#fff8ec] sm:text-4xl [text-wrap:balance]">
                  Дістати сусідку
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#dfd0be]">
                  Збирай предмети, розставляй пастки в кімнатах і ховайся у шафі, поки бабуся Наташа не схопила качалку!
                </p>
              </div>
            </div>

            {/* Episode Selector */}
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {EPISODES.map((ep) => {
                const active = selectedEp === ep.id;
                const rec = hud.savedProgress[ep.id];
                return (
                  <button
                    key={ep.id}
                    onClick={() => setSelectedEp(ep.id)}
                    className={`flex cursor-pointer flex-col items-start rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#f5c451] bg-[#3d2b1d]'
                        : 'border-[#4a3425] bg-[#1b120d] hover:border-[#8f6748]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-extrabold text-[#f5c451]">
                        Епізод {ep.id}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              rec && rec.stars >= s
                                ? 'fill-[#facc15] text-[#facc15]'
                                : 'text-[#4e3828]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="font-display mt-1 text-sm font-bold text-[#fff7eb]">
                      {ep.title.replace(/^Епізод \d+: /, '')}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#cbb39c]">
                      {ep.pranks.length} пранків · {Math.round(ep.timeLimit / 60)} хв
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
              <div className="text-xs text-[#cbb39c]">
                Керування: клік по кімнаті або WASD · E — дія
              </div>
              <button
                onClick={() => {
                  setTasksOpen(false);
                  engineRef.current?.startEpisode(selectedEp);
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] px-8 py-3 font-display text-base font-extrabold text-[#1f140d] shadow-lg transition-colors hover:bg-[#fbbf24] sm:w-auto whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Грати</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === PAUSE OVERLAY === */}
      {hud?.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#18100b]/60 p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#6e4c34] bg-[#241913] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-black text-[#fff8ec]">Пауза</h2>
            <p className="mt-1 text-sm text-[#cbb39c]">{hud.episodeTitle}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#f59e0b] py-2.5 font-display text-sm font-bold text-[#1f140d] hover:bg-[#fbbf24]"
              >
                <Play className="h-4 w-4 fill-current" />
                Продовжити
              </button>
              <button
                onClick={() => engineRef.current?.restartEpisode()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#5a3f2c] bg-[#33241b] py-2.5 text-sm font-bold text-[#fdf6ec] hover:bg-[#473326]"
              >
                <RotateCcw className="h-4 w-4" />
                Спочатку
              </button>
              <button
                onClick={() => engineRef.current?.goToTitle()}
                className="cursor-pointer rounded-xl py-2 text-xs font-bold text-[#cbb39c] hover:text-white"
              >
                На головний екран
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === VICTORY / DEFEAT OVERLAY === */}
      {(hud?.phase === 'won' || hud?.phase === 'lost') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#18100b]/65 p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-[#6e4c34] bg-[#241913] p-7 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex justify-center gap-1.5">
              {hud.phase === 'won' ? (
                [1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-9 w-9 ${
                      s <= hud.earnedStars
                        ? 'fill-[#facc15] text-[#facc15]'
                        : 'text-[#4e3828]'
                    }`}
                  />
                ))
              ) : (
                <ArtemPortrait sizeClass="h-20 w-20" />
              )}
            </div>
            <h2 className="font-display text-3xl font-black text-[#fff8ec]">
              {hud.phase === 'won' ? 'Наташа в шоці!' : 'Ой, спіймала!'}
            </h2>
            <p className="mt-2 text-sm text-[#dfd0be]">
              {hud.phase === 'won'
                ? 'Усі пранки спрацювали! Артем — справжній король розіграшів.'
                : hud.lossReason ?? 'Спробуй ще раз і ховайся у шафу!'}
            </p>

            <div className="mt-5 flex items-center justify-center gap-6 border-y border-[#4a3324] py-3.5 text-sm">
              <div>
                <div className="text-[11px] text-[#c9b29a]">Бали</div>
                <div className="font-mono-num text-xl font-bold text-[#86efac]">{hud.score}</div>
              </div>
              <div className="h-8 w-px bg-[#4a3324]" />
              <div>
                <div className="text-[11px] text-[#c9b29a]">Пранки</div>
                <div className="font-mono-num text-xl font-bold text-[#fde68a]">
                  {hud.pranksDone}/{hud.pranksTotal}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {hud.phase === 'won' && hud.episodeId < EPISODES.length && (
                <button
                  onClick={() => {
                    const nextId = hud.episodeId + 1;
                    setSelectedEp(nextId);
                    engineRef.current?.startEpisode(nextId);
                  }}
                  className="cursor-pointer rounded-xl bg-[#f59e0b] px-5 py-2.5 font-display text-sm font-extrabold text-[#1f140d] hover:bg-[#fbbf24]"
                >
                  Наступний епізод
                </button>
              )}
              <button
                onClick={() => engineRef.current?.restartEpisode()}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#5a3f2c] bg-[#33241b] px-5 py-2.5 text-sm font-bold text-[#fdf6ec] hover:bg-[#473326]"
              >
                <RotateCcw className="h-4 w-4" />
                Ще раз
              </button>
              <button
                onClick={() => engineRef.current?.goToTitle()}
                className="cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold text-[#cbb39c] hover:text-white"
              >
                Меню
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
