import { AbsoluteFill, Sequence, Audio, OffthreadVideo, useVideoConfig, useCurrentFrame, staticFile as remotionStaticFile, registerRoot, Composition, interpolate, spring, Easing, random as seededRandom, Freeze } from 'remotion';
import { SafeImage as Img } from './components/SafeImage';
const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const staticFile = (path: string) => {
    if (!path || typeof path !== 'string') return TRANSPARENT_PIXEL;
    if (/^(https?:|data:|blob:)/i.test(path.trim())) return path.trim();
    const cleanPath = path.replace(/^\/?public\//, '');
    if (cleanPath.trim() === '' || cleanPath.endsWith('/')) return TRANSPARENT_PIXEL;
    return remotionStaticFile(cleanPath);
};
import { noise2D } from '@remotion/noise';
import React, { createContext, useContext, useMemo } from 'react';
import masterJsonRaw from '../master_timeline.json';

// Chromium Decode Guard: Intercepts HTMLImageElement.decode() rejections
// in headless Linux/Chromium environments so Remotion's internal <Img> never deadlocks.
if (typeof window !== 'undefined' && typeof HTMLImageElement !== 'undefined') {
  const originalDecode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () {
    return originalDecode.call(this).catch((err: any) => {
      console.warn('[ImageDecodeGuard] Bypassed decode rejection:', err?.message || err);
      return Promise.resolve();
    });
  };
}

import { LayoutRouter, SmartMedia } from './components/Layouts';
import { TypographyRouter } from './components/Typography';
import { MotionGraphicsRouter } from './components/MotionGraphics';
import { EffectsDirector } from './components/Effects';
import { CaptionDirector } from './components/CaptionDirector';
import { DynamicLiquidGrid } from './components/DynamicLiquidGrid';
import { DynamicIslandNotch, LiquidGlassShowcaseCard } from './components/AppleGlassMedia';
import { MonolithEngine } from './components/MonolithEngine';
import { Floating3DCardsCanvas } from './components/Floating3DCards';
import { GlobalFinisher } from './components/GlobalFinisher';
import { CinematicChapterReveal } from './components/CinematicChapterReveal';
import { MagnatesStage } from './components/MagnatesStage';
import { ZAxisCrashTransition } from './components/transition1';
import { SpatialWhipTransition } from './components/transition2';
import { ThermalFlareTransition } from './components/transition3';
import { RackToBlackTransition } from './components/transition4';
import { LumaDissolveTransition } from './components/transition5';
import { ParallaxSlideTransition } from './components/transition6';
import { ZoomSpinVortexTransition } from './components/transition7';
import { PrismDispersionTransition } from './components/transition8';
import { GlitchDataTearTransition } from './components/transition9';
import { CinematicMatchCutTransition } from './components/transition10';
import { CameraWallTransition } from './components/transition11';
import { ShortsGlassOutro } from './components/ShortsGlassOutro';
import { AnimatedExplanation } from './components/AnimatedExplanation';
import { ShowcaseRegistry } from './Showcases';


export const useCamera = () => ({ xPan: 0, yPan: 0, zScale: 1.0 });

const getParallaxMultiplier = (role: string, depth: number) => {
    if (role === 'background') return 0.2;
    if (role === 'hero') return 1.0;
    if (role === 'foreground') return 1.5;
    return Math.max(0.1, 1 - ((depth || 10) / 100));
};

const rawAny = masterJsonRaw as any;
const normalisedTimeline = (rawAny.timeline ?? []).map((s: any) => s).filter(Boolean);


// ==========================================
// TRANSITION ROTATION ENGINE
// ==========================================
const transitionPool = [
    'ZAxisCrash', 'SpatialWhip', 'ThermalFlare', 'RackToBlack',
    'LumaDissolve', 'ParallaxSlide', 'ZoomSpinVortex',
    'PrismDispersion', 'GlitchDataTear', 'CinematicMatchCut',
    'CameraWall'
];
let activePool = [...transitionPool];

const shuffle = (array: any[], seedStr: string) => {
    let currentIndex = array.length, randomIndex;
    let seedOffset = 0;
    while (currentIndex != 0) {
        randomIndex = Math.floor(seededRandom(seedStr + seedOffset) * currentIndex);
        seedOffset++;
        currentIndex--;
        [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
    }
    return array;
};

const videoSeed = (masterJsonRaw as any)?.channel || 'default_video';
activePool = shuffle([...transitionPool], videoSeed);
let transitionIndex = 0;

normalisedTimeline.forEach((scene: any, i: number) => {
    // 1. Authoritative Semantic Transition from The_Brain.py master timeline
    const trans = scene.outgoingTransition ?? scene.transition;
    if (trans !== undefined && trans !== null && trans !== '') {
        scene.outgoingTransition = trans;
        return;
    }
    // 2. Cinematic Default Fallback: Hard Cut (none)
    scene.outgoingTransition = 'none';
});

const masterJson: any = {
  ...rawAny,
  timeline: normalisedTimeline,
};

// ==========================================
// THE EDITORIAL DIRECTOR
// ==========================================
const getEditorialVariants = (scene: any, sceneIndex: number) => {
      return {
        layout: scene.layout_variant || 1,
        captionEnabled: scene.captions?.enabled !== false,
        captionPreset: scene.caption_preset || scene.visual?.caption_preset || 'GlassPill',
        lighting: scene.effects_theme || 'none',
        particles: scene.effects_theme || 'none',
        cameraSpeed: scene.camera_focus === 'hero' ? 'slow' : 'medium',
        colorGrade: scene.color_temp === 'warm' ? '#D4AF37' : '#FFFFFF',
        energy: scene.energy || 5,
      };
  };


const getTreatmentCSS = (treatment: string) => {
  switch(treatment) {
    case 'black_and_white_halftone':
      return { filter: 'grayscale(100%) contrast(200%) brightness(80%)', mixBlendMode: 'multiply' as any };
    case 'neon_green_texture':
      return { filter: 'drop-shadow(0 0 15px #15FF00) hue-rotate(90deg) saturate(300%)' };
    case 'high_contrast_silhouette':
      return { filter: 'brightness(0) drop-shadow(0 10px 20px rgba(0,0,0,0.8))' };
    case 'duotone':
      return { filter: 'grayscale(100%) sepia(100%) hue-rotate(180deg) saturate(400%)' };
    default:
      return { filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.8))' };
  }
};

const DynamicElement = ({ src, duration, motion, continuousMotion, delay, treatment, depth, transformOrigin, composition, role, focus }: any) => {
  const frame = useCurrentFrame();
  const { fps, width: compW, height: compH } = useVideoConfig();
  
  const isEntering = frame >= delay;
  const activeFrame = isEntering ? frame - delay : 0;
  
  const springProgress = spring({ frame: activeFrame, fps, config: { damping: 14, stiffness: 80, mass: 1.5 } });

  let enterX = 0, enterY = 0, enterScale = 1;
  if (motion?.enter === 'left') enterX = interpolate(springProgress, [0, 1], [-compW, 0]);
  if (motion?.enter === 'right') enterX = interpolate(springProgress, [0, 1], [compW, 0]);
  if (motion?.enter === 'bottom') enterY = interpolate(springProgress, [0, 1], [compH, 0]);
  if (motion?.enter === 'top') enterY = interpolate(springProgress, [0, 1], [-compH, 0]);
  if (motion?.enter === 'pop' || (!motion?.enter)) enterScale = interpolate(springProgress, [0, 1], [0, 1]);

  let driftX = continuousMotion?.type === 'drift_left' ? -activeFrame * (continuousMotion?.speed === 'slow' ? 0.5 : 2) : 0;
  let driftY = continuousMotion?.type === 'bob' ? Math.sin(activeFrame * 0.05) * 20 : 0;
  
  let rotation = continuousMotion?.type === 'bob' ? Math.cos(activeFrame * 0.02) * 2 : 0;
  if (role === 'document' || role === 'paper') rotation += Math.sin(activeFrame * 0.03) * 1.5;
  if (role === 'money') rotation += Math.cos(activeFrame * 0.08) * 5;

  const treatmentStyles = getTreatmentCSS(treatment);

  const coverage = composition?.screen_coverage || 0.4;
  const sizePct = Math.min(100, Math.sqrt(coverage) * 100);
  
  const posStyles: React.CSSProperties = { 
     justifyContent: 'center', 
     alignItems: 'center',
     padding: composition?.safe_margin ? `${composition.safe_margin}px` : '0px'
  };
  
  if (composition?.anchor === 'bottom_right') { posStyles.justifyContent = 'flex-end'; posStyles.alignItems = 'flex-end'; }
  else if (composition?.anchor === 'bottom_left') { posStyles.justifyContent = 'flex-start'; posStyles.alignItems = 'flex-end'; }
  else if (composition?.anchor === 'top_right') { posStyles.justifyContent = 'flex-end'; posStyles.alignItems = 'flex-start'; }
  else if (composition?.anchor === 'top_left') { posStyles.justifyContent = 'flex-start'; posStyles.alignItems = 'flex-start'; }
  else if (composition?.anchor === 'left') { posStyles.justifyContent = 'flex-start'; posStyles.alignItems = 'center'; }
  else if (composition?.anchor === 'right') { posStyles.justifyContent = 'flex-end'; posStyles.alignItems = 'center'; }

  const pMult = getParallaxMultiplier(role, depth || 10);
  const parallaxX = 0;
  const parallaxY = 0;
  const parallaxScale = 1.0; 

  let blurStr = 'none';
  if (focus === 'hero' && role !== 'hero' && depth < 500) {
      blurStr = 'blur(4px)';
  } else if (focus === 'background' && role !== 'background') {
      blurStr = 'blur(6px)';
  }

  return (
    <AbsoluteFill style={{ zIndex: depth || 10, pointerEvents: 'none', opacity: isEntering ? 1 : 0, ...posStyles }}>
      <SmartMedia 
        src={src} 
        style={{ 
          transformOrigin: transformOrigin || 'center',
          transform: `translate3d(${enterX + driftX + parallaxX}px, ${enterY + driftY + parallaxY}px, 0px) scale(${enterScale * parallaxScale}) rotate(${rotation}deg)`, 
          width: `${sizePct}%`, 
          height: `${sizePct}%`, 
          objectFit: composition?.fit || 'contain',
          ...treatmentStyles,
          filter: blurStr,
        }} 
      />
    </AbsoluteFill>
  );
};


const CinematicOverlay = ({ src, durationInFrames }: { src: string, durationInFrames: number }) => {
    if (!src) return null;
    const frame = useCurrentFrame();
    const { width: compW, height: compH } = useVideoConfig();
    const isPortraitOverlay = compH > compW;
    const safeDuration = Math.max(15, Number(durationInFrames) || 90);
    const triggerFrame = 2;
    const dt = frame - triggerFrame;
    const activePulse = dt >= -3 && dt <= 22 ? Math.exp(-Math.pow((dt - 4) / 7.0, 2)) : 0;
    const backdropFade = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
    const exitFade = safeDuration > 24
        ? interpolate(frame, [safeDuration - 8, safeDuration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
        : 1;

    return (
        <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 50, opacity: exitFade }}>
            <AbsoluteFill
                style={{
                    background: 'radial-gradient(ellipse at 50% 48%, rgba(4,7,14,0.42) 0%, rgba(2,4,9,0.72) 100%)',
                    backdropFilter: `blur(${backdropFade * 16}px) saturate(130%)`,
                    WebkitBackdropFilter: `blur(${backdropFade * 16}px) saturate(130%)`,
                    opacity: backdropFade,
                }}
            />
            <DynamicIslandNotch firstTrigger={triggerFrame} lastTrigger={triggerFrame} activePulse={activePulse} />
            <AbsoluteFill
                style={{
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '64px 120px',
                    boxSizing: 'border-box',
                }}
            >
                <div style={{ width: isPortraitOverlay ? 'min(88vw, 940px)' : 'min(60vw, 1320px)', height: isPortraitOverlay ? 'min(48vh, 860px)' : 'min(68vh, 840px)' }}>
                    <LiquidGlassShowcaseCard
                        src={staticFile(src)}
                        triggerFrame={triggerFrame}
                        originOffsetX={0}
                        tiltDegY={0}
                        index={0}
                    />
                </div>
            </AbsoluteFill>
        </AbsoluteFill>
    );
};


const hasNonEmptyObject = (val: any): boolean =>
    Boolean(val && typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length > 0);

const SceneContent = ({ scene, index }: any) => {
    const { fps } = useVideoConfig();
    const isLiquidGrid = ((scene.scene_type === 'dynamic_grid' || scene.visual?.scene_type === 'dynamic_grid') && (scene.visual?.assets || scene.assets || []).some((a: any) => (a.local_path || a.downloaded_path) && a.layer !== 'background' && a.type !== 'video'));
    const isAnimatedNumber = scene.graphics && ['animatednumber', 'animated_number'].includes(String(scene.graphics.graphics_type || '').toLowerCase());
    const isYouTube = scene.scene_type === 'youtube' || scene.visual?.scene_type === 'youtube' || (scene.media_paths?.[0] && String(scene.media_paths[0]).toLowerCase().includes('youtube')) || (scene.media_path && String(scene.media_path).toLowerCase().includes('youtube')) || Boolean(scene.visual?.youtube_query) || Boolean(scene.youtube_query);
    const explicitExplanationType = scene.scene_type === 'animated_explanation' || scene.visual?.scene_type === 'animated_explanation';
    const explanationPayloadObj = hasNonEmptyObject(scene.explanation_payload)
        ? scene.explanation_payload
        : hasNonEmptyObject(scene.visual?.explanation_payload)
            ? scene.visual.explanation_payload
            : null;
    const isExplanation = !isLiquidGrid && (explicitExplanationType || (!isYouTube && Boolean(explanationPayloadObj)));

    return (
        <AbsoluteFill>
            {/* VISUAL ROUTING ENGINE */}
            {(scene.scene_type === 'monolith' && scene.monolith_payload?.assetSrc && String(scene.monolith_payload.assetSrc).trim() !== '') ? (
                <MonolithEngine payload={{...(scene.monolith_payload || {}), bgVideoSrc: scene.media_paths?.[0] ? staticFile(scene.media_paths[0]) : '', assetSrc: staticFile(scene.monolith_payload.assetSrc)}} />
            ) : (scene.scene_type === 'floating_cards' || scene.visual?.scene_type === 'floating_cards' || (scene.floating_cards_payload && Object.keys(scene.floating_cards_payload).length > 0) || (scene.visual?.floating_cards_payload && Object.keys(scene.visual.floating_cards_payload).length > 0)) ? (
                <Floating3DCardsCanvas payload={{
                    ...(scene.floating_cards_payload || scene.visual?.floating_cards_payload || {}),
                    actualDurationFrames: scene.visualDurFrames,
                    bgVideoSrc: scene.media_paths?.[0] ? staticFile(scene.media_paths[0]) : '',
                    subjects: ((scene.floating_cards_payload?.subjects || scene.visual?.floating_cards_payload?.subjects) || []).map((sub: any, i: number) => {
                        const asset = (scene.visual?.assets || [])[i];
                        const resolvedImg = asset?.local_path || sub.imageUrl || '';
                        return {
                            ...sub,
                            imageUrl: resolvedImg,
                        };
                    }),
                }} />
            ) : (scene.scene_type === 'chapter_reveal') ? (
                <CinematicChapterReveal chapterNumber={scene.chapter_payload?.chapterNumber || 1} subtitle={scene.chapter_payload?.subtitle || ""} bgImgUrl={scene.visual?.assets?.find((a:any) => a.role === 'bg_chapter')?.local_path || ""} leftAssetUrl={scene.visual?.assets?.find((a:any) => a.role === 'left_chapter')?.local_path || ""} rightAssetUrl={scene.visual?.assets?.find((a:any) => a.role === 'right_chapter')?.local_path || ""} sfxUrl={scene.chapter_payload?.sfxUrl || scene.visual?.sfxUrl || scene.sfxUrl} accentColor={scene.chapter_payload?.accentColor || scene.visual?.accentColor || scene.accentColor} />
            ) : (scene.scene_type === 'magnates_2.5d' || scene.visual?.scene_type === 'magnates_2.5d' || scene.scene_type === 'two_part_whip' || scene.visual?.scene_type === 'two_part_whip') ? (
                <MagnatesStage payload={scene.visual || {}} durationInFrames={Math.max(1, scene.visualDurFrames || 1)} />
            ) : isExplanation ? (
                (scene.explanation_video_ready || String(scene.media_paths?.[0] || scene.media_path || '').includes('explain_')) ? (
                    <OffthreadVideo
                        muted
                        src={staticFile(scene.media_paths?.[0] || scene.media_path || '')}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <AnimatedExplanation 
                        payload={scene.explanation_payload || scene.visual?.explanation_payload || {}} 
                        sceneStartMs={scene.timing?.start_ms || 0} 
                        durationInFrames={scene.visualDurFrames || Math.max(1, scene.audioDurFrames - scene.overlapFrames)} 
                    />
                )
            ) : isLiquidGrid ? (
                <DynamicLiquidGrid 
                    bgVideoUrl={scene.media_paths?.[0] || scene.media_path || ''} 
                    assets={(scene.visual?.assets || scene.assets || []).filter((a: any) => (a.local_path || a.downloaded_path) && a.layer !== 'background' && a.type !== 'video').map((a: any) => ({
                        url: a.local_path || a.downloaded_path || '', 
                        title: a.title || '', 
                        subtitle: a.subtitle || '', 
                        trigger_start_ms: a.trigger_start_ms,
                        trigger_frame: a.trigger_frame
                    }))} 
                    sceneWords={scene.words}
                    sceneStartMs={scene.timing?.start_ms || 0}
                    durationInFrames={scene.visualDurFrames || Math.max(1, scene.audioDurFrames - scene.overlapFrames)}
                />
            ) : (
                <div style={{ position: 'absolute', inset: 0, animationName: scene.cutStyle === 'split_cut' ? 'none' : 'crossFocus', animationDuration: `${scene.overlapFrames / fps}s` }}>
                    <div style={{ position: 'absolute', inset: 0, animationName: scene.overlay_image ? 'slowZoomBg' : 'none', animationDuration: `${scene.visualDurFrames / fps}s`, animationTimingFunction: 'linear', animationFillMode: 'forwards' }}>
                        <LayoutRouter scene={scene} duration={scene.visualDurFrames} isEven={scene.isEven} variants={scene.editorialVariants} />
                    </div>
                    <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', pointerEvents: 'none' }}>
                        {scene.visual_elements?.map((el: any, elIdx: number) => {
                            const mediaPath = (scene.media_paths || (scene.media_path ? [scene.media_path] : []))[elIdx];
                            if (el.role && el.role !== 'background' && el.role !== 'video' && mediaPath && !mediaPath.endsWith('.mp4')) {
                                return <DynamicElement key={`fg-${elIdx}`} src={staticFile(mediaPath)} duration={scene.visualDurFrames} motion={el.motion} continuousMotion={el.continuous_motion} delay={Math.round((scene.stagger || 0) * fps * elIdx)} treatment={el.treatment} depth={el.depth} transformOrigin={el.transform_origin} composition={el.composition} role={el.role} focus={scene.focus} />;
                            }
                            return null;
                        })}
                    </div>
                </div>
            )}
            <EffectsDirector variants={scene.editorialVariants} events={scene.events} />
            <Sequence from={0} durationInFrames={Math.max(1, scene.audioDurFrames - scene.overlapFrames)}>
                {scene.graphics && scene.graphics.graphics_type && scene.graphics.graphics_type !== 'none' && !isYouTube && !isExplanation && !(isLiquidGrid && isAnimatedNumber) ? <MotionGraphicsRouter graphics={{...scene.graphics, trigger_frame: scene.graphics.trigger_start_ms ? Math.round(((scene.graphics.trigger_start_ms - scene.timing.start_ms) / 1000) * fps) : scene.graphics.trigger_frame}} sceneIndex={index} variants={scene.editorialVariants} durationInFrames={Math.max(1, scene.audioDurFrames - scene.overlapFrames)} /> : null}
            </Sequence>
            {scene.overlay_image && !isYouTube && !isExplanation && (
                <Sequence from={Math.floor((Math.max(0, (scene.overlay_start_ms || scene.timing.start_ms) - scene.timing.start_ms) / 1000) * fps)} durationInFrames={Math.max(1, scene.visualDurFrames - Math.floor((Math.max(0, (scene.overlay_start_ms || scene.timing.start_ms) - scene.timing.start_ms) / 1000) * fps))}>
                    <CinematicOverlay src={scene.overlay_image} durationInFrames={Math.max(1, scene.visualDurFrames - Math.floor((Math.max(0, (scene.overlay_start_ms || scene.timing.start_ms) - scene.timing.start_ms) / 1000) * fps))} />
                </Sequence>
            )}
            {scene.words && scene.words.length > 0 && !isAnimatedNumber && !isExplanation && scene.editorialVariants?.captionEnabled !== false && scene.scene_type !== 'floating_cards' && scene.visual?.scene_type !== 'floating_cards' && (scene.scene_type !== 'monolith' || !scene.monolith_payload?.assetSrc) && scene.scene_type !== 'magnates_2.5d' && scene.scene_type !== 'two_part_whip' && (!scene.floating_cards_payload || Object.keys(scene.floating_cards_payload).length === 0) && (!scene.visual?.floating_cards_payload || Object.keys(scene.visual?.floating_cards_payload).length === 0) && (!scene.monolith_payload?.assetSrc) && (scene.caption_preset || scene.visual?.caption_preset) !== 'none' && (
                <CaptionDirector scene={scene} />
            )}
        </AbsoluteFill>
    );
};

const TransitionSceneA = ({ scene, index, offsetFrames = 15 }: any) => {
    return (
        <Sequence from={offsetFrames - scene.visualDurFrames} layout="none">
            <SceneContent scene={scene} index={index} />
        </Sequence>
    );
};

const TransitionSceneB = ({ scene, index, offsetFrames = 15 }: any) => {
    return (
        <AbsoluteFill>
            <Sequence durationInFrames={offsetFrames} layout="none">
                <Freeze frame={0}>
                    <SceneContent scene={scene} index={index} />
                </Freeze>
            </Sequence>
            <Sequence from={offsetFrames} layout="none">
                <SceneContent scene={scene} index={index} />
            </Sequence>
        </AbsoluteFill>
    );
};

const AutomatedDocumentary = () => {
  const { fps, durationInFrames } = useVideoConfig();
  const msToFrames = (ms: number) => Math.round((ms / 1000) * fps);

  // Determine global frame positioning for absolute sequences
  let activeGraphicUntil = 0;
    const mappedScenes = masterJson.timeline.map((scene: any, i: number) => {
      // Exact absolute timing from Whisper
      const startMs = scene.timing?.start_ms || (i * 3000);
      const audioDurMs = scene.timing?.duration_ms || 3000;
      
      const startFrame = Math.max(0, msToFrames(startMs));
      const audioDurFrames = Math.max(1, msToFrames(audioDurMs));
      
      // Look ahead to the next scene to prevent 1-frame rounding gaps, and hold final scene through trailing tail frames (0 black frames)
      let visualDurFrames = audioDurFrames;
      if (i < masterJson.timeline.length - 1) {
          const nextStartMs = masterJson.timeline[i+1].timing?.start_ms || ((i+1) * 3000);
          const nextStartFrame = Math.max(0, msToFrames(nextStartMs));
          visualDurFrames = Math.max(1, nextStartFrame - startFrame);
      } else if (durationInFrames > startFrame) {
          visualDurFrames = Math.max(audioDurFrames, durationInFrames - startFrame);
      }
      
      // Cut Director Variables
      const cutStyle = scene.applied_cut_style || 'l_cut';
      const overlapFrames = 0; // Disabled forced drift to keep perfect absolute sync
      
      return {
          ...scene,
          startFrame,
          visualDurFrames,
          audioDurFrames,
          overlapFrames,
          cutStyle,
          isEven: i % 2 === 0,
          editorialVariants: getEditorialVariants(scene, i)
      };
  });

  return (
    <GlobalFinisher>
      <AbsoluteFill style={{ backgroundColor: '#000' }}>
         
         {/* 6. Decoupled Audio & Visual Timeline */}
         {mappedScenes.map((scene: any, index: number) => {
            
            return (
               <React.Fragment key={scene.scene_id || index}>
                  
                  {/* VISUAL SEQUENCE */}
                  <Sequence from={scene.startFrame} durationInFrames={scene.visualDurFrames}>
                      <SceneContent scene={scene} index={index} />
                  </Sequence>

                  {/* CUSTOM TRANSITION ROUTER */}
                  {scene.outgoingTransition && scene.outgoingTransition !== 'none' && mappedScenes[index + 1] && (() => {
                      const isCameraWall = scene.outgoingTransition === 'CameraWall';
                      const transDuration = isCameraWall ? 60 : 30;
                      const offsetFrames = isCameraWall ? 30 : 15;

                      return (
                          <Sequence 
                              from={scene.startFrame + scene.visualDurFrames - offsetFrames} 
                              durationInFrames={transDuration}
                              style={{ zIndex: 9999 }}
                          >
                              {scene.outgoingTransition === 'ZAxisCrash' && (
                                  <ZAxisCrashTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'SpatialWhip' && (
                                  <SpatialWhipTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'ThermalFlare' && (
                                  <ThermalFlareTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'RackToBlack' && (
                                  <RackToBlackTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'LumaDissolve' && (
                                  <LumaDissolveTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'ParallaxSlide' && (
                                  <ParallaxSlideTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'ZoomSpinVortex' && (
                                  <ZoomSpinVortexTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'PrismDispersion' && (
                                  <PrismDispersionTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'GlitchDataTear' && (
                                  <GlitchDataTearTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={25} />
                              )}
                              {scene.outgoingTransition === 'CinematicMatchCut' && (
                                  <CinematicMatchCutTransition SceneA={<TransitionSceneA scene={scene} index={index} />} SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} />} durationInFrames={30} />
                              )}
                              {scene.outgoingTransition === 'CameraWall' && (
                                  <CameraWallTransition 
                                      SceneA={<TransitionSceneA scene={scene} index={index} offsetFrames={30} />} 
                                      SceneB={<TransitionSceneB scene={mappedScenes[index + 1]} index={index + 1} offsetFrames={30} />} 
                                      durationInFrames={60}
                                      galleryVideos={[
                                          ...mappedScenes.slice(0, index).map((s: any) => staticFile(s.visual_asset || s.media_path)).filter(Boolean).reverse(),
                                          ...mappedScenes.slice(index + 2).map((s: any) => staticFile(s.visual_asset || s.media_path)).filter(Boolean)
                                      ]}
                                  />
                              )}
                          </Sequence>
                      );
                  })()}

                  {/* DECOUPLED AUDIO SEQUENCE (Allows exact J/L overlapping independently of visual duration) */}
                  <Sequence from={scene.startFrame} durationInFrames={scene.audioDurFrames}>
                      {/* Sub-scene audio triggers go here, master audio handles voiceover */}
                  </Sequence>
               </React.Fragment>
            );
         })}
      </AbsoluteFill>
      
      {/* Inline styles for cross-focus animation engine */}
      <style>{`
          @keyframes crossFocus {
             0% { filter: blur(20px); opacity: 0; }
             100% { filter: blur(0px); opacity: 1; }
          }
          @keyframes slowZoomBg {
             0% { transform: scale(1.0); filter: blur(0px); }
             15% { filter: blur(6px); }
             100% { transform: scale(1.15); filter: blur(8px); }
          }
      `}</style>
    </GlobalFinisher>
  );
};


const RemotionRoot = () => {
  // meta.total_duration_ms can be stale when chapter reveals add 5000ms each but the
  // merged master_timeline.json carries the pre-chapter-reveal value from the PREP phase.
  // Always derive from the actual last scene end so the composition is never truncated.
  const metaDurationMs = masterJson.meta?.total_duration_ms || masterJson.metadata?.total_duration_ms || 0;
  const lastSceneEndMs = masterJson.timeline?.length
    ? Math.max(...masterJson.timeline.map((s: any) =>
        (s.timing?.start_ms || 0) + (s.timing?.duration_ms || 0)
      ))
    : 0;
  const totalDurationMs = Math.max(metaDurationMs, lastSceneEndMs, 10000);
  const totalFrames = Math.max(1, Math.round((totalDurationMs / 1000) * 30)) + 60;
  const _isShortComp = Boolean(
    (masterJson as any)?.meta?.is_short ||
    (masterJson as any)?.meta?.height === 1920 ||
    (masterJson as any)?.meta?.aspect_ratio === '9:16' ||
    String((masterJson as any)?.channel || '').toLowerCase().includes('chimp')
  );
  return (
    <>
      <Composition id="AutomatedDocumentary" component={AutomatedDocumentary} durationInFrames={totalFrames} fps={30} width={_isShortComp ? 1080 : 2560} height={_isShortComp ? 1920 : 1333} />
      <Composition
        id="ShortsGlassOutro"
        component={ShortsGlassOutro}
        durationInFrames={90}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          thumbnailSrc: 'test_thumb.png',
          headline: 'WATCH FULL VIDEO',
          subtext: '(First link in description 👇)',
        }}
      />
      <ShowcaseRegistry />
    </>
  );
};

registerRoot(RemotionRoot);
