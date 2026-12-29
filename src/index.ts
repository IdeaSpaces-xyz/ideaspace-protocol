// @ideaspaces/protocol — reference implementation of the ideaspace shape

// Local primitives — filesystem-backed building blocks for the agent's
// session-start orientation, Note authoring, and `_agent/` contract handling.
export {
  findNearestAgent,
  findSpaceRoot,
  readContract,
  composeContractAlongPath,
  CONTRACT_FILES,
} from "./space.js";
export {
  composeAgreementAlongPath,
  CONTRACT_SOURCES,
  PROMPT_PLACEMENTS,
  CONTENT_REPRESENTATIONS,
  DEFAULT_AGREEMENT_FULL_BYTES,
} from "./agreement.js";
export type {
  ContractSource,
  PromptPlacement,
  ContentRepresentation,
  ContractEntryRepresentation,
  AgreementUnreadable,
  AgreementIssueCode,
  AgreementIssue,
  AgreementContextFile,
  AgreementLevel,
  ComposedAgreement,
} from "./agreement.js";

export type {
  SpaceRoot,
  SpaceContract,
  ContractEntry,
  ContractFile,
  ComposedSpace,
  ComposedContract,
  ComposedContractEntry,
  ContractLevel,
} from "./space.js";

export {
  assembleAwareness,
  assembleContentAwareness,
  assembleContentFocus,
  assembleContentReference,
  assembleContentTree,
  renderContentAwareness,
  renderContentFocus,
  discoverSkillEntries,
  CONTENT_AWARENESS_SECTIONS,
  CONTENT_AWARENESS_PLACEMENTS,
} from "./awareness.js";
export {
  assembleContentLook,
  renderContentLook,
  shortContentLook,
} from "./content-look.js";
export {
  assembleContentState,
  renderContentState,
  renderContentTail,
} from "./content-state.js";
export type { ContentState, RenderContentTailOpts } from "./content-state.js";
export type {
  ContentLookFrame,
  ContentLookOmitted,
  RenderContentLookOpts,
  AssembleContentLookOpts,
  ContentLookDirectoryChild,
  ContentLookPostHandle,
  ContentLookSectionChild,
  ContentLookChild,
  ContentLookProjectedMember,
  ContentLookTarget,
  ContentLookManifest,
  ContentLookDiagnostic,
  ContentLookResult,
} from "./content-look.js";

export type {
  SkillEntry,
  AssembleAwarenessOpts,
  AssembleContentAwarenessOpts,
  AssembleContentFocusOpts,
  AssembleContentReferenceOpts,
  AssembleContentTreeOpts,
  ContentTreeDepth,
  RenderContentAwarenessOpts,
  ContentAwarenessSection,
  ContentAwarenessPlacement,
  ContentAwarenessPosition,
  ContentAwarenessNow,
  ContentAwarenessTreeEntry,
  ContentAwarenessTree,
  ContentAwarenessContractEntry,
  ContentAwarenessSkill,
  ContentAwarenessActivity,
  ContentAwarenessManifest,
  ContentAwarenessDiagnosticStatus,
  ContentAwarenessDiagnostic,
  ContentAwarenessResult,
  ContentFocusPosition,
  ContentFocusTreeEntry,
  ContentFocusTree,
  ContentFocusContractEntry,
  ContentFocusSkill,
  ContentFocusManifest,
  ContentFocusDiagnostic,
  ContentFocusResult,
} from "./awareness.js";

// Base repository ownership — one pure lexical classifier shared by generic
// Content readers and named extension operations.
export { classifyRepositoryPath } from "./repository-path.js";
export type {
  RepositoryPathTargetKind,
  RepositoryPathClassification,
} from "./repository-path.js";

// Awareness data primitives — local git/fs state for session-start orientation
// and capture safety. The plugin (and other surfaces) format these into the
// session block; these return data, not rendered text.
export {
  gitState,
  recentActivity,
  lastCommitTime,
  resolveRepoRoot,
  pathStatus,
  pathRevision,
  isIdeaspacePath,
  stagedIdeaspacePaths,
  undeterminedNote,
} from "./git.js";
export type {
  GitState,
  RecentActivity,
  CommitInfo,
  ChangedFile,
  PathStatus,
} from "./git.js";

// Local-effect contract — pure request/result types and preflight validators.
// The package root remains mutation-free: the only executable addition here is
// the read-only `pathRevision` fact above. Mutation is available only through
// the explicit `@ideaspaces/protocol/local-effects` subpath.
export {
  validateLocalEffectPath,
  validateWriteMarkdownRequest,
  validateCommitPathsRequest,
} from "./local-effects.js";
export type {
  LocalEffectOperation,
  LocalEffectReadOperation,
  PathObjectId,
  PathRevision,
  WriteRevisionPrecondition,
  LocalEffectValue,
  FrontmatterUpdate,
  WriteMarkdownRequest,
  CommitPathInput,
  LocalEffectTrailers,
  LocalEffectIdentity,
  CommitPathsRequest,
  LocalEffectPhase,
  LocalEffectFailureCode,
  SelectedPathRevision,
  WriteMarkdownOk,
  CommitPathsOk,
  LocalEffectPartial,
  LocalEffectError,
  WriteMarkdownResult,
  CommitPathsResult,
  LocalEffectResult,
  PathRevisionReadOk,
  PathRevisionReadError,
  PathRevisionReadResult,
  LocalGitResult,
  LocalGitRunner,
  LocalEffectFileStat,
  LocalEffectReadFileSystem,
  LocalEffectFileSystem,
  LocalEffectCapabilities,
  LocalEffectValidationIssue,
  LocalEffectValidationResult,
} from "./local-effects.js";

export {
  readRootHandle,
  readWorkspaceRepositories,
} from "./workspace.js";
export type {
  RootHandle,
  WorkspaceRepository,
  WorkspaceReadOptions,
} from "./workspace.js";

export {
  projectContentTreeMembers,
  projectRootMapMembers,
  renderContentTreeProjection,
  renderRootMapMembers,
} from "./map-projection.js";

// A Map about anything: what a Note's Map is about, whether two typed links name one entity,
// and the Maps about one entity among the Notes a reader already holds (schema/map-about.md).
export {
  ABOUT_POSITION_TYPES,
  OTHERS_LINE_LIMIT,
  CURSOR_FROM_OTHERS,
  isAddressShaped,
  parseAboutLink,
  parseAbout,
  sameEntity,
  aboutMaps,
  readMapFromOthers,
} from "./map-about.js";
export type {
  AboutWarning,
  AboutParseResult,
  AboutContext,
  AboutMapCarrier,
  AboutMapHit,
  AboutMapsResult,
  AboutMapsOutcome,
  MapFromOthersWarning,
  MapFromOthers,
} from "./map-about.js";
export type {
  ContentTreeMemberPresentation,
  ProjectedContentTreeMember,
  ContentTreeMapProjection,
  RootMapMemberPresentation,
  RootMapMemberInput,
  ProjectedRootMapMember,
  RenderRootMapMembersOptions,
} from "./map-projection.js";

export {
  walkPathContext,
  spaceRootLevel,
  currentBranchLevel,
  renderPosition,
} from "./path-context.js";
export type {
  PathContext,
  PathLevel,
  WalkPathContextOpts,
  RenderPositionOpts,
} from "./path-context.js";

export { collectDocDependencies, staleDocSignals } from "./stale-docs.js";
export type {
  DocDependency,
  DriftSignal,
  StaleSignal,
  BrokenRefSignal,
} from "./stale-docs.js";

// Skill catalog — the distribution-canonical reference content (8 universal
// skills), consumed by the plugin build and the MCP server's resource serving.
export { listSkills, readSkill } from "./skills.js";
export type { SkillInfo, Skill } from "./skills.js";

// Foundation core — the canonical conduct seed scaffolds compose into a new
// space's `_agent/foundation.md`. Default content, not a conformance
// requirement; the markdown asset ships at templates/foundation-core.md for
// non-TS runtimes.
export { FOUNDATION_CORE, FOUNDATION_CORE_VERSION } from "./foundation-core.js";

export {
  stripFrontmatter,
  composeFrontmatter,
  extractSummary,
  extractDescription,
  parseFrontmatter,
  inspectFrontmatterSyntax,
} from "./frontmatter.js";
export type { Frontmatter, FrontmatterSyntax } from "./frontmatter.js";

// Portable supporting material — one pure lexical operation over an already
// extracted relative Markdown destination. No filesystem lookup or mutation.
export {
  ASSET_DIRECTORY,
  REPOSITORY_IMAGE_FIELD,
  REPOSITORY_IMAGE_MAX_BYTES,
  REPOSITORY_IMAGE_SOURCE,
  REPOSITORY_IMAGE_TYPES,
  checkRepositoryImageBytes,
  resolveAssetReference,
  resolveRepositoryImageDeclaration,
} from "./assets.js";
export type {
  AssetReferenceResolution,
  RepositoryImageBytesCheck,
  RepositoryImageDeclaration,
  RepositoryImageMediaType,
  RepositoryImageProblemCode,
} from "./assets.js";

// A repository's identity image: README.md's `image:` field, checked on disk.
// A problem is a result, never fatal.
export { readRepositoryImage } from "./repository-image.js";
export type { RepositoryImage, RepositoryImageRead } from "./repository-image.js";

// Portable collaboration threads — standard named extension `_threads/`:
// immutable dated posts, DAG timeline reconstruction, curated README lens,
// and worktree path resolution.
export {
  THREADS_DIRECTORY,
  HOSTED_THREAD_ID,
  THREAD_KINDS,
  parseThreadPost,
  inspectThreadPosts,
  currentThreadMap,
  parseAddressees,
  THREAD_ADDRESSEE_MAX_LENGTH,
  THREAD_ADDRESSEES_MAX,
  parseWrittenBy,
  WRITTEN_BY_NAME_MAX,
  threadPostWriter,
  reconstructThreadTimeline,
  isThreadPosition,
  resolveThreadGitPath,
  parseThreadAttachment,
  isPostReference,
  parseThreadAgreementAttachment,
  resolveThreadParent,
  resolveThreadPostById,
  childThreadsOfPost,
} from "./threads.js";
export type {
  ThreadAttachment,
  ThreadAttachmentParseResult,
  ThreadAttachmentRoot,
  ResolvedThreadParent,
  ThreadParentResolution,
  KnownThreadKind,
  ThreadKind,
  ThreadPostFrontmatter,
  ThreadPostFieldWarning,
  ThreadMark,
  ThreadPost,
  ThreadPostParseResult,
  ThreadPostSource,
  ThreadPostInspection,
  CurrentThreadMap,
  CurrentThreadMapOptions,
  CurrentThreadMapSkip,
  ThreadNode,
  ThreadTimeline,
  WrittenBy,
} from "./threads.js";

// Time — a folder that keeps time, by placement (a Thread) or by its Agreement's
// `keeps_time: true`: entries, order, the DAG, entries setting state, the current
// Map, and the as_of / since / newest selections. The Thread names above are
// these operations under the Thread rule.
export {
  ENTRY_KINDS,
  LEGACY_ENTRY_KINDS,
  readsTime,
  parseEntry,
  inspectEntries,
  currentMap,
  reconstructTimeline,
  entryWriter,
  asksTo,
  selectEntries,
  resolveTimeCursor,
  resolveEntryById,
  supersededIds,
  isEntryPath,
  entryInstant,
  dateFromFileName,
} from "./time.js";
export type {
  KnownEntryKind,
  EntryKind,
  TimeKeeping,
  EntryFrontmatter,
  EntryFieldWarning,
  EntryMark,
  Entry,
  Ask,
  AskState,
  AsksToOptions,
  EntryParseResult,
  EntryReadResult,
  ParseEntryOptions,
  EntrySource,
  EntryHandle,
  InspectEntriesOptions,
  EntryInspection,
  CurrentMapOptions,
  CurrentMapSkip,
  CurrentMap,
  EntryNode,
  EntryTimeline,
  TimeCursor,
  ResolvedTimeCursor,
  TimeCursorResolution,
  TimeWindow,
  EntrySelection,
} from "./time.js";

// Portable Map frontmatter — ordered addresses, canonical repository URLs,
// exact Git pins, representation ceilings, and access vocabulary. No fetch, access, or hosted lifecycle.
export {
  MAP_DEPTHS,
  SUBJECT_KINDS,
  CAPABILITY_LADDER,
  CAPABILITY_OPTIONS,
  CAPABILITY_OPTION_IMPLIED_AT,
  MAP_DISCLOSURE_CAPABILITY,
  parseCoreThreadReference,
  REVISION_PATTERN,
  normalizeSubjectKind,
  isValidSubjectKind,
  isValidCapability,
  isValidCapabilityOption,
  capabilityRank,
  parseCanonicalRepoUrl,
  parseMap,
  buildMap,
  isPinnedMomentMap,
  isMapRootName,
  parseMapPositionAddress,
  formatMapPositionAddress,
  resolveMapPositionAddress,
  readMemberCursor,
} from "./maps.js";
export type {
  MapDepth,
  CoreThreadReference,
  SubjectKind,
  Capability,
  CapabilityOption,
  MapDisclosure,
  MapBuildInput,
  MapBuildResult,
  MapRoot,
  MapPositionMember,
  MapAddressMember,
  MapMember,
  MapBlock,
  MapParseIssueCode,
  MapParseIssue,
  MapParseResult,
  CanonicalRepoUrlParseResult,
  MapPositionAddress,
  MapPositionAddressRoot,
  MapPositionAddressParseResult,
  MapPositionAddressUnresolvedCode,
  MapPositionAddressResolution,
  MapPositionAddressContext,
  MemberCursorReading,
} from "./maps.js";

// Portable Space root identity — optional selected-entrypoint declaration,
// current and legacy forms, deterministic 96-bit formatting, and pure lazy-alignment
// evaluation over caller-supplied trusted evidence. No discovery or mutation.
export {
  ROOT_NODE_ID_BYTES,
  ROOT_NODE_ID_PATTERN,
  CURRENT_ROOT_NODE_ID_PATTERN,
  parseRootNodeId,
  isValidRootNodeId,
  rootNodeIdFromBytes,
  mintRootNodeId,
  evaluateRootIdentity,
} from "./root-identity.js";
export type {
  RootNodeIdFormat,
  RootNodeIdParseResult,
  RootNodeIdEntropy,
  RootIdentityEvidenceSource,
  RootIdentityEvidence,
  RootIdentityEvidenceFact,
  InvalidRootIdentityEvidence,
  RootIdentityState,
  RootIdentityEvaluation,
} from "./root-identity.js";

// Progressive-disclosure Markdown inspection — summary, ATX outline, or one
// exact section. Pure string inspection plus a local read-only file wrapper.
export {
  inspectMarkdown,
  inspectMarkdownFile,
  summarizeMarkdown,
} from "./markdown-inspection.js";
export type {
  MarkdownInspectionMode,
  MarkdownHeading,
  MarkdownInspectionRequest,
  MarkdownSummaryInspection,
  MarkdownOutlineInspection,
  MarkdownSectionQuery,
  MarkdownSectionInspection,
  MarkdownInspection,
} from "./markdown-inspection.js";

// Conformance — check whether a directory is a conformant ideaspace. Read-only;
// validates the shape against SPEC.md + the runtime-loaded frontmatter schema.
export { validateSpace } from "./conformance.js";
export type { ConformanceReport, ConformanceIssue } from "./conformance.js";

// Change-layer commit trailers — the checkable form of schema/trailers.md.
// Pure string in/out; never invokes git. Surfaces stamp; this builds/parses/mints.
export {
  isValidChangeId,
  slugify,
  formatChangeId,
  mintChangeId,
  changeIdGrep,
  parseTrailers,
  buildTrailers,
  appendTrailers,
  CHANGE_ID_PATTERN,
} from "./trailers.js";
export type { Op, Trailers } from "./trailers.js";

export {
  projectCacheKey,
  sessionIdCachePath,
  changeCachePath,
  parsePersistedChange,
  readPersistedChange,
  armingDecision,
  readSeenRef,
  SEEN_REF,
} from "./surface-state.js";
export type { PersistedChange, ArmingDecision } from "./surface-state.js";


// Canonical access shape (the historical maps import path re-exports the same words).
export {
  CAPABILITIES, ACCESS_LEVELS, ACCESS_TARGET_KINDS, ACTING_SUBJECT_KINDS, OWNING_SUBJECT_KINDS,
  isActingSubjectKind, expandCapabilities, COMPANY_MEMBER_CAPABILITIES, copyOperationRequirements,
  accessLevelProfile, intersectAccessCapabilities, canPassAccess, parseAccessGrant,
  mapLegacyCapability, parseAccessOwnership,
} from "./access.js";
export type {
  AccessLevel, AccessTargetKind, AccessLevelProfile, AccessSubject, AccessGrant, ActingSubjectKind,
  AccessGrantParseResult, LegacyCapabilityMapping, AccessOwnership, AccessOwnershipParseResult, CopyOperationRequirements,
} from "./access.js";

export { check, list, who, companyRepoViewerGrant } from "./access.js";

// The four verbs — the pure shape of schema/verbs.md: request validation with the three guards,
// the answer check (said first, closed facts, next a verb call), the one render, and the spelling
// per route, and the words a said sentence never contains. No filesystem, Git or network.
export {
  VERBS,
  VERB_NAMESPACE,
  VERB_ROUTES,
  DEPTHS,
  POST_REQUESTS,
  MAP_REQUESTS,
  REACHING_REQUESTS,
  FACT_FIELDS,
  OUTCOMES,
  VERB_REASON_CODES,
  SAID_FORBIDDEN_WORDS,
  spellVerb,
  isServiceAddress,
  isListStart,
  isHandle,
  LIST_ITEM_FIELDS,
  LIST_NAME_MAX,
  resolveVerbName,
  validateVerbRequest,
  checkVerbAnswer,
  renderVerbAnswer,
} from "./verbs.js";
export type {
  Verb,
  VerbRoute,
  PostRequest,
  MapRequest,
  FactField,
  VerbOutcome,
  VerbReasonCode,
  VerbEntry,
  VerbContext,
  VerbRequest,
  VerbCall,
  VerbRequestCheck,
  VerbAnswer,
  VerbAnswerProblemCode,
  VerbAnswerProblem,
  VerbAnswerCheck,
} from "./verbs.js";
export type { AccessTarget, AccessRelation, AccessObject, AccessActor, AccessFacts, AccessAnswer, AccessPath } from "./access.js";
export {
  checkConnector,
  compareConnectorPins,
  couldNotCheck as connectorCouldNotCheck,
  placeToSay as connectorPlaceToSay,
  movesAlone as connectorMovesAlone,
  buildRefMatches as connectorBuildRefMatches,
  kindVersionOf as connectorKindVersionOf,
  holesOf as connectorHolesOf,
  notRead as connectorNotRead,
  yesCovers as connectorYesCovers,
  readGetDeclaration,
  readSignInDeclaration,
  readSignInDeclarations,
  readRunDeclaration,
  readStatusDeclaration,
  KIND_VERSION as CONNECTOR_KIND_VERSION,
  KIND_REFERENCE as CONNECTOR_KIND_REFERENCE,
  MAX_FILES as CONNECTOR_MAX_FILES,
  MAX_FILE_BYTES as CONNECTOR_MAX_FILE_BYTES,
  MAX_TOTAL_BYTES as CONNECTOR_MAX_TOTAL_BYTES,
  PLAIN_ARGUMENT,
  RUN_CHECKS as CONNECTOR_RUN_CHECKS,
  GET_MODES as CONNECTOR_GET_MODES,
  SIGN_IN_MODES as CONNECTOR_SIGN_IN_MODES,
  RUN_MODES as CONNECTOR_RUN_MODES,
  MCP_SERVER_RESERVED as CONNECTOR_MCP_SERVER_RESERVED,
  MODES_READ as CONNECTOR_MODES_READ,
} from "./connector.js";
export type {
  Check as ConnectorCheck,
  Finding as ConnectorFinding,
  ConnectorFiles,
  PinComparison as ConnectorPinComparison,
  Snapshot as ConnectorSnapshot,
  KindVersion as ConnectorKindVersion,
  Holes as ConnectorHoles,
  HoleReport as ConnectorHoleReport,
  SignInReport as ConnectorSignInReport,
  NotUsable as ConnectorNotUsable,
  YesReport as ConnectorYesReport,
  YesCoverage as ConnectorYesCoverage,
  GetDeclaration,
  SignInDeclaration,
  KeySignInDeclaration,
  OwnSignInDeclaration,
  RunDeclaration,
  CliRunDeclaration,
  McpServerRunDeclaration,
  PublisherPolicy,
  StatusDeclaration,
  SignInOption as ConnectorSignInOption,
} from "./connector.js";
