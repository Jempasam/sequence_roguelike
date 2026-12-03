/**
 * @packageDocumentation
 * The game, free of any environment dependency. An adapter builds a {@link Platform} and calls
 * {@link startGame} with it.
 */

export { ASSET_PATHS, AssetError, Assets, MemoryAssets } from "./engine/assets"
export type { AssetErrorReason, AssetPath, ImagePath, LayeredImagePath } from "./engine/assets"
export {
    AllPass, BandPass, BiquadFilter, Compressor, Delay, Distortion, Gain, HighPass, HighShelf, LowPass, LowShelf,
    NullAudioPort, Notch, Pan, Peaking, Reverb, SOUND_SETTINGS_FORMAT, SOUND_SLOT_KEY, SoundPlayer,
    SoundSettings,
} from "./engine/audio"
export type { SoundFilter, SoundOptions, SoundPath, SoundSettingsSave } from "./engine/audio"
export { Atlas, AtlasEntry, Packer, PagedAtlas, RenderAtlas } from "./engine/atlas"
export type {
    AtlasEntryOptions, AtlasImageItem, AtlasImageOptions, AtlasItem, AtlasOptions, AtlasRect, AtlasRegion,
    AtlasReserveItem, PackedRect, PackerOptions, PackerPage, PackerSize,
} from "./engine/atlas"
export {
    arcShape, Camera, createLitMaterial, curveSegmentsOf, Gpu, Lighting, listIndices, Material, MAX_VERTICES,
    MeshBuilder, MITER_LIMIT, Model, ModelSurface, multiLineShape, MultiModel, MultiModelSurface, OrbitCamera,
    Painter, polygonShape, Primitive, RAW_VERTEX_SIZE, rectShape, RenderTexture, ScreenSurface, setLighting,
    Shader, Shape, Sprite, STANDARD_SHADE, Texture, TextureSurface, thickLineShape, triangleShape,
} from "./engine/gpu"
export type {
    BlendMode, BlendState, ColorMode, DataLayout, DepthBuffer, DepthTest, GpuLimits, MeshPart,
    ModelDescription, PainterOptions, Placement, Point, Reach, RenderTextureOptions, ShaderSource, Surface, TargetSurface,
    UniformInfo, UniformType, UniformValue, ViewSize,
} from "./engine/gpu"
export { decodeOra, decodePng, OraError, PngError, shrinkPixels } from "./engine/image"
export type { OraErrorReason, OraImage, OraLayer, PixelData, PngErrorReason } from "./engine/image"
export {
    ActionMap, AXIS_PRESS_THRESHOLD, buttons, deviceKindOf, gamepad, InputSystem, isAxisBinding, isBinding,
    isDeviceUse, isPress, isRelease, key, KEYBOARD, keys, mouse, MOUSE, PAD_CONTROLS, pad, REPEAT_DELAY,
    REPEAT_INTERVAL, sameBinding, sameDevice, stick, STICK_DEADZONE,
} from "./engine/input"
export type {
    ActionBindings, ActionMapOptions, ActionOccurrence, ActionSample, AxisBinding, AxisValue, Binding, Device,
    DeviceKind, Direction, InputEvent, InputEventType, InputFrame, PadControl, Side,
} from "./engine/input"
export {
    command, Console, CONSOLE_KEY, CONSOLE_SECOND_KEY, ConsoleView, expandLine, group, lexLine, MAX_CONSOLE_LINES, named, optional, tokensOf, whole,
} from "./engine/console"
export type {
    Arg, Command, CommandContext, ConsoleLine, ConsoleLineKind, GroupParsed, LineCheck, ValuesOf,
} from "./engine/console"
export {
    Aabb, Color, fractalNoise3, Frustum, hash32, hashText, hashUnit, jagged, lerp, Mat4, octaveNoise3,
    outsidePoint, Quat, Ray, valueNoise3, Vec3,
} from "./engine/math"
export type { Containment } from "./engine/math"
export {
    after, Animator, animationFn, effectFn, once, queue, timed, together,
} from "./engine/animation"
export type { Animation, Effect } from "./engine/animation"
export {
    burst, emitAlong, emitInside, emitOutline, follow, MAX_BURST_PARTICLES, motionAt, ParticleBurst,
    ParticleSpec, ParticleSystem, pick, pickTwo, Rate, reachOf, rigid, seededRandom,
} from "./engine/particles"
export type {
    BurstOptions, Fill, Follower, Motion, Part, ParticleBounds, ParticleDrawOptions, Random,
} from "./engine/particles"
export {
    BadSecretFault, ClientSocket, ConnectionLostFault, DEFAULT_CAPACITY, DEFAULT_OPEN_TIMEOUT,
    Fault, faultOf, HostLostServerFault,
    ManualScheduler, MemoryConnection, NetError, NetSync, NotHostFault, Outbox, OUTBOX_LIMIT, OutboxFullFault,
    PeerConnection, PeerJsConnection, PeerJsSignaling, PTPClientSocket, PTPHostSocket, PTPSharedSocket, PTPSymSocket, QueuedPeer,
    RANDOM_TEXT,
    readSession,
    RefusedFault, Room, RoomFullFault, RoomNotFoundFault, RoomTakenFault,
    SESSION_VERSION, SessionClient, SessionExpiredFault, SessionHost, SessionPeer, SignalingClient, signalingAt,
    UnreachableFault, VersionMismatchFault, writeSession,
} from "./engine/net"
export type {
    Admission, ChannelKind, Connection, ConnectionState, JoinOptions, NetErrorReason, Peer, PeerRole,
    OpenDeadline, PeerJsConnectionOptions, PeerJsKind, PeerJsRelayed, RandomText, RoomCreation, RoomEntry, RoomEvent, RoomOptions, RoomTiming, SessionClientOptions,
    SessionHostOptions, SessionInfo, SessionLink, SessionSocket, SharedOptions, SharedRole, Signaling, SignalingConnector,
    SignalPath,
} from "./engine/net"
export * from "./lifetime"
export { MemoryStorage, SaveError, SaveSlot } from "./engine/save"
export type { Migration, SaveErrorReason, SaveFormat } from "./engine/save"
export { BitmapFont, contrastRatio, luminance, MIN_CONTRAST, outlineAgainst, TextLayout } from "./engine/text"
export type { BitmapFontOptions, Glyph, GridFontOptions, Tint } from "./engine/text"
export {
    AnimationChain, ArrowScroll, Box, Bubble, Button, Choice, Component, Container, ContentContainer, ContextMenu,
    CURSOR_BLINK, Dial, DirtyRegion, EMPTY_HINT, FitBox, FrameClock, Image, instant, Label, Layer,
    MAX_DIRTY_RECTS, MIN_VIRTUAL_HEIGHT, OverflowContainer,
    Fade, NineSlice, NumberInput, Panel, Paragraph, Parallax, readTransition, Rect, Rope, Scroll, sizeHint,
    Dropdown, Toggle,
    RangeSlider, Slider, Stack, Tabs, warpedSpans, WARP_FLOOR, TextInput, TileRun, Tilt, Tooltip, TOOLTIP_DELAY, Transition, UI_BINDINGS, uiActions,
    DEFAULT_SIDES, placeBubble, PopupBubble,
    UiRoot, WHEEL_STEP, WrapBox,
} from "./engine/ui"
export type {
    BubbleOutline, BubbleSide, BubbleSize, BubblePlacement, PopupBubbleFrame, PopupBubbleOptions,
    PopupBubbleTarget,
    Align, UiAnimation, ArrowScrollOptions, BoxDirection, BoxOptions, BoxSlot, BubbleOptions, BubbleTarget, ButtonOptions,
    ChoiceOptions, DialLook,
    DropdownOption, ChoiceStep, FitMode, ImageOptions, LabelOptions, MenuEntry, NavigationAxis, NineSliceMargins,
    NineSliceOptions, NumberInputOptions, OverflowContainerOptions, PanelOptions, ParagraphOptions, ParallaxAxes, ParallaxLayer, ParallaxOptions, ParallaxPlace, PopupAnchor, Pose,
    ScrollOptions, Size, SizeHint, RangeSliderOptions, SliderOptions, StackSlot, StateLooks, TabPage, TabsOptions, TextAlign,
    TextInputOptions, Theme, Tiling, TiltLimits,
    TransitionFrame, TransitionPicture, TransitionPlay, TransitionScript, UiAction, UiEvent, UiEventType,
    UiRootOptions,
} from "./engine/ui"
export {
    concat, deferred, isGroup, joinText, Keyword, KeywordWord, plainText, spansOf, svgContours,
} from "./semantic"
export type {
    ColoredText, ContourPoint, LinkedText, Semantic, Stringable, SvgPath, Text, TextColor, TextDisplay,
    TextSpan,
} from "./semantic"
export { startBotw, startCosmos, startGame, startScribblenauts } from "./game"
export { GAMEPAD_BUTTONS } from "./platform"
export type {
    AssetsPort, AudioPort, AudioStage, BiquadKind, ClipboardPort, FilterContext, PlayOptions, Sound, Voice, GamepadAxis, GamepadButton, GamepadState, GfxPort, InputPort, LoopPort,
    Cancel, FocusPort, NetPort, Platform, PlayerStorage, RawInputEvent, StoragePort, SyncLink, SyncPeer,
    SyncPort, SyncRole, SyncRoom, TimerPort,
} from "./platform"
