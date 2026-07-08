/**
 * Facebook / Meta Ads Manager — UI-as-a-state-machine
 * =====================================================
 *
 * This XState v5 machine models the ENTIRE creation flow of the Meta Ads Manager
 * ("Auction" buying type), the way a human actually walks through the UI:
 *
 *     Campaign  ─▶  Ad set  ─▶  Ad  ─▶  Review & Publish
 *
 * The three "levels" (campaign / ad set / ad) are treated as one continuous
 * machine, exactly as the task asked. The whole point of visualising it is to
 * make the *confusion* legible: notice how many settings are conditional on a
 * single earlier choice (the campaign Objective), how "Advantage+" toggles hide
 * or reveal whole panels, and how the same concept (a "goal") shows up under
 * three different names at three different levels.
 *
 * Enum values (OUTCOME_TRAFFIC, LOWEST_COST_WITHOUT_CAP, call-to-action types,
 * optimization goals, placement positions, …) are the REAL Graph API v25.0
 * values, verified against the live account this was built for.
 *
 * Visualise it:
 *   • Stately VS Code extension  → "Open Visual Editor" on this file
 *   • https://stately.ai/editor  → paste this file / import from GitHub
 *   • `npm run dev`              → live @statelyai/inspect inspector (see App.tsx)
 *
 * The machine is intentionally PURE: no network calls, no invoked actors. Every
 * decision is either an explicit state (so it shows up as a node) or a context
 * assignment (for free-form values like budget amount or ad copy).
 *
 * The objective→location→goal dependency is ENFORCED, not just documented: the
 * conversion-location and performance-goal transitions are guarded by the real
 * matrix (LOCATIONS_BY_OBJECTIVE / goalsFor below), so illegal combinations are
 * literally unreachable in the graph — try picking "Instagram profile visits"
 * under a Sales campaign and the edge simply won't fire. That enforced tangle IS
 * the confusion, made honest.
 */

import { setup, assign } from 'xstate';

/* ────────────────────────────────────────────────────────────────────────────
 * Domain enums (real Meta Graph API v25.0 values)
 * ──────────────────────────────────────────────────────────────────────────── */

export type BuyingType = 'AUCTION' | 'RESERVATION';

/** ODAX outcome-driven objectives (the only ones new campaigns can use). */
export type Objective =
  | 'OUTCOME_AWARENESS'
  | 'OUTCOME_TRAFFIC'
  | 'OUTCOME_ENGAGEMENT'
  | 'OUTCOME_LEADS'
  | 'OUTCOME_APP_PROMOTION'
  | 'OUTCOME_SALES';

export type SpecialAdCategory =
  | 'NONE'
  | 'CREDIT'
  | 'EMPLOYMENT'
  | 'HOUSING'
  | 'ISSUES_ELECTIONS_POLITICS'
  | 'FINANCIAL_PRODUCTS_SERVICES';

/** "Where do you want to drive [x]?" — depends entirely on the objective. */
export type ConversionLocation =
  | 'WEBSITE'
  | 'APP'
  | 'WEBSITE_AND_APP'
  | 'MESSENGER'
  | 'INSTAGRAM'
  | 'WHATSAPP'
  | 'CALLS'
  | 'INSTANT_FORMS'
  | 'ON_YOUR_AD' // instant forms / lead on the ad itself
  | 'FACEBOOK_PAGE'
  | 'VIDEO_VIEWS'
  | 'POST_ENGAGEMENT';

/** optimization_goal — "Performance goal" in the UI. */
export type PerformanceGoal =
  | 'REACH'
  | 'IMPRESSIONS'
  | 'AD_RECALL_LIFT'
  | 'THRUPLAY'
  | 'TWO_SECOND_CONTINUOUS_VIDEO_VIEWS'
  | 'LINK_CLICKS'
  | 'LANDING_PAGE_VIEWS'
  | 'POST_ENGAGEMENT'
  | 'PAGE_LIKES'
  | 'EVENT_RESPONSES'
  | 'CONVERSATIONS'
  | 'LEAD_GENERATION'
  | 'QUALITY_LEAD'
  | 'QUALITY_CALL'
  | 'OFFSITE_CONVERSIONS'
  | 'VALUE'
  | 'VISIT_INSTAGRAM_PROFILE'
  | 'APP_INSTALLS'
  | 'APP_INSTALLS_AND_OFFSITE_CONVERSIONS';

/** bid_strategy at campaign or ad-set level. */
export type BidStrategy =
  | 'LOWEST_COST_WITHOUT_CAP' // "Highest volume" / "Highest value"
  | 'LOWEST_COST_WITH_BID_CAP' // "Bid cap"
  | 'COST_CAP' // "Cost per result goal"
  | 'LOWEST_COST_WITH_MIN_ROAS'; // "ROAS goal"

export type BudgetType = 'DAILY' | 'LIFETIME';

/** billing_event. */
export type BillingEvent =
  | 'IMPRESSIONS'
  | 'LINK_CLICKS'
  | 'THRUPLAY'
  | 'POST_ENGAGEMENT';

export type AttributionWindow =
  | '1D_CLICK'
  | '7D_CLICK'
  | '1D_CLICK_1D_VIEW'
  | '7D_CLICK_1D_VIEW';

export type AdFormat =
  | 'SINGLE_IMAGE_OR_VIDEO'
  | 'CAROUSEL'
  | 'COLLECTION';

export type CreativeSource = 'MANUAL_UPLOAD' | 'CATALOG';

/** call_to_action_type — a heavily-truncated but representative real list. */
export type CallToAction =
  | 'NO_BUTTON'
  | 'LEARN_MORE'
  | 'SHOP_NOW'
  | 'SIGN_UP'
  | 'SUBSCRIBE'
  | 'DOWNLOAD'
  | 'BOOK_TRAVEL'
  | 'GET_OFFER'
  | 'GET_QUOTE'
  | 'CONTACT_US'
  | 'APPLY_NOW'
  | 'BUY_NOW'
  | 'ORDER_NOW'
  | 'SEE_MENU'
  | 'GET_DIRECTIONS'
  | 'CALL_NOW'
  | 'SEND_MESSAGE'
  | 'WHATSAPP_MESSAGE'
  | 'INSTALL_APP'
  | 'USE_APP'
  | 'PLAY_GAME'
  | 'WATCH_MORE'
  | 'DONATE_NOW'
  | 'REQUEST_TIME'
  | 'LISTEN_NOW'
  | 'FOLLOW_PAGE'
  | 'LIKE_PAGE';

export type Gender = 'ALL' | 'MEN' | 'WOMEN';

/** Standard-event pixel conversions (real Meta standard-event names). */
export type ConversionEvent =
  | 'PURCHASE'
  | 'LEAD'
  | 'COMPLETE_REGISTRATION'
  | 'ADD_TO_CART'
  | 'ADD_PAYMENT_INFO'
  | 'INITIATE_CHECKOUT'
  | 'ADD_TO_WISHLIST'
  | 'SEARCH'
  | 'VIEW_CONTENT'
  | 'CONTACT'
  | 'SUBSCRIBE'
  | 'START_TRIAL'
  | 'SUBMIT_APPLICATION'
  | 'DONATE'
  | 'SCHEDULE'
  | 'FIND_LOCATION'
  | 'CUSTOMIZE_PRODUCT';

/** The ad's link destination (destination_type at the creative level). */
export type AdDestinationType =
  | 'WEBSITE'
  | 'APP_DEEPLINK'
  | 'INSTANT_FORM'
  | 'MESSENGER'
  | 'INSTAGRAM_DIRECT'
  | 'WHATSAPP'
  | 'PHONE_CALL'
  | 'FACEBOOK_EVENT';

/** Variable an A/B test splits on. */
export type ABTestVariable =
  | 'CREATIVE'
  | 'AUDIENCE'
  | 'PLACEMENT'
  | 'DELIVERY_OPTIMIZATION'
  | 'PRODUCT_SET'
  | 'CUSTOM';

/** pacing_type. Accelerated is legacy and only for a few reach/reservation cases. */
export type DeliveryType = 'STANDARD' | 'ACCELERATED';

/* ────────────────────────────────────────────────────────────────────────────
 * Context — every setting the UI can hold, in one bag
 * ──────────────────────────────────────────────────────────────────────────── */

export interface AdsManagerContext {
  // ── Campaign level ──────────────────────────────────────────────
  buyingType: BuyingType;
  objective: Objective | null;
  specialAdCategories: SpecialAdCategory[];
  campaignName: string;
  abTestEnabled: boolean;
  abTestVariable: ABTestVariable | null;
  /** "Advantage+ Shopping Campaign" (ASC) — a fully-automated Sales-only campaign type. */
  advantagePlusShopping: boolean;
  /** "Advantage campaign budget" (formerly CBO). When true, budget lives on the campaign. */
  advantageCampaignBudget: boolean;
  campaignBudgetType: BudgetType;
  campaignBudgetAmount: number | null;
  campaignBidStrategy: BidStrategy;
  campaignSpendingLimit: number | null;

  // ── Ad set level ────────────────────────────────────────────────
  adSetName: string;
  conversionLocation: ConversionLocation | null;
  /** dataset/pixel + event, only relevant for website/app conversion locations. */
  pixelId: string | null;
  conversionEvent: ConversionEvent | null;
  /** Product catalog id — required for catalog sales / Collection / ASC. */
  catalogId: string | null;
  performanceGoal: PerformanceGoal | null;
  costPerResultGoal: number | null; // only for COST_CAP / bid-cap / ROAS
  deliveryType: DeliveryType;
  /** Frequency cap (impressions per N days) — Awareness/Reach & Reservation only. */
  frequencyCap: number | null;
  frequencyDays: number | null;
  /** % of budget reserved for existing customers (ASC only). */
  existingCustomerBudgetPct: number | null;
  /** "Dynamic creative" / flexible format — Meta mixes your assets into combinations. */
  dynamicCreative: boolean;
  // Budget & schedule (only when NOT advantageCampaignBudget)
  adSetBudgetType: BudgetType;
  adSetBudgetAmount: number | null;
  adSetBidStrategy: BidStrategy;
  billingEvent: BillingEvent;
  scheduleStart: string | null;
  scheduleEnd: string | null;
  dayparting: boolean; // "Run ads on a schedule" (lifetime budget only)
  attributionWindow: AttributionWindow;
  // Audience
  advantageAudience: boolean; // "Advantage+ audience" vs "Original audiences"
  customAudiences: string[];
  lookalikeAudiences: string[];
  excludedAudiences: string[];
  locations: string[];
  ageMin: number;
  ageMax: number;
  gender: Gender;
  languages: string[];
  detailedTargeting: string[]; // interests / behaviours / demographics
  detailedTargetingExpansion: boolean; // "Advantage detailed targeting"
  // Placements
  advantagePlacements: boolean; // "Advantage+ placements" (automatic) vs "Manual"
  publisherPlatforms: string[]; // facebook | instagram | audience_network | messenger | threads
  facebookPositions: string[];
  instagramPositions: string[];
  messengerPositions: string[];
  audienceNetworkPositions: string[];
  devicePlatforms: string[]; // mobile | desktop

  // ── Ad level ────────────────────────────────────────────────────
  adName: string;
  partnershipAd: boolean; // branded content / partnership label
  facebookPageId: string | null;
  instagramAccountId: string | null;
  adFormat: AdFormat | null;
  creativeSource: CreativeSource;
  mediaAssetIds: string[];
  primaryText: string;
  headline: string;
  description: string;
  callToAction: CallToAction;
  adDestinationType: AdDestinationType | null;
  destinationUrl: string | null;
  displayLink: string | null;
  urlParameters: string | null; // UTM etc.
  advantageCreativeEnhancements: boolean; // "Advantage+ creative"
  multiAdvertiserAds: boolean;
  // Tracking
  trackWebsiteEvents: boolean;
  trackAppEvents: boolean;
  trackOfflineEvents: boolean;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Events
 * ──────────────────────────────────────────────────────────────────────────── */

export type AdsManagerEvent =
  // navigation
  | { type: 'NEXT' }
  | { type: 'BACK' }
  | { type: 'PUBLISH' }
  | { type: 'SAVE_DRAFT' }
  | { type: 'RESET' }
  // campaign
  | { type: 'SET_BUYING_TYPE'; value: BuyingType }
  | { type: 'CHOOSE_OBJECTIVE'; value: Objective }
  | { type: 'SET_SPECIAL_AD_CATEGORIES'; value: SpecialAdCategory[] }
  | { type: 'SET_CAMPAIGN_NAME'; value: string }
  | { type: 'TOGGLE_AB_TEST'; value: boolean; variable?: ABTestVariable }
  | { type: 'TOGGLE_ADVANTAGE_SHOPPING'; value: boolean }
  | { type: 'TOGGLE_ADVANTAGE_CAMPAIGN_BUDGET'; value: boolean }
  | { type: 'SET_CAMPAIGN_BUDGET'; budgetType: BudgetType; amount: number }
  | { type: 'SET_CAMPAIGN_BID_STRATEGY'; value: BidStrategy }
  | { type: 'SET_CAMPAIGN_SPENDING_LIMIT'; value: number }
  // ad set
  | { type: 'SET_AD_SET_NAME'; value: string }
  | { type: 'CHOOSE_CONVERSION_LOCATION'; value: ConversionLocation }
  | { type: 'SET_PIXEL'; pixelId: string; event: ConversionEvent }
  | { type: 'SET_CATALOG'; catalogId: string }
  | { type: 'SET_PERFORMANCE_GOAL'; value: PerformanceGoal }
  | { type: 'SET_AD_SET_BUDGET'; budgetType: BudgetType; amount: number }
  | { type: 'SET_AD_SET_BID_STRATEGY'; value: BidStrategy; costPerResult?: number }
  | { type: 'SET_BILLING_EVENT'; value: BillingEvent }
  | { type: 'SET_DELIVERY_TYPE'; value: DeliveryType }
  | { type: 'SET_FREQUENCY_CAP'; impressions: number; days: number }
  | { type: 'SET_EXISTING_CUSTOMER_BUDGET'; pct: number }
  | { type: 'SET_SCHEDULE'; start: string; end: string | null }
  | { type: 'TOGGLE_DAYPARTING'; value: boolean }
  | { type: 'TOGGLE_DYNAMIC_CREATIVE'; value: boolean }
  | { type: 'SET_ATTRIBUTION'; value: AttributionWindow }
  | { type: 'TOGGLE_ADVANTAGE_AUDIENCE'; value: boolean }
  | { type: 'SET_AUDIENCE'; custom?: string[]; lookalike?: string[]; excluded?: string[] }
  | { type: 'SET_DEMOGRAPHICS'; ageMin?: number; ageMax?: number; gender?: Gender; locations?: string[]; languages?: string[] }
  | { type: 'SET_DETAILED_TARGETING'; interests: string[] }
  | { type: 'TOGGLE_DETAILED_TARGETING_EXPANSION'; value: boolean }
  | { type: 'TOGGLE_ADVANTAGE_PLACEMENTS'; value: boolean }
  | { type: 'SET_PLACEMENTS'; publisherPlatforms?: string[]; facebook?: string[]; instagram?: string[]; messenger?: string[]; audienceNetwork?: string[]; devices?: string[] }
  // ad
  | { type: 'SET_AD_NAME'; value: string }
  | { type: 'TOGGLE_PARTNERSHIP_AD'; value: boolean }
  | { type: 'SET_IDENTITY'; pageId: string; instagramId: string | null }
  | { type: 'CHOOSE_FORMAT'; value: AdFormat }
  | { type: 'SET_CREATIVE_SOURCE'; value: CreativeSource }
  | { type: 'SET_MEDIA'; assetIds: string[] }
  | { type: 'SET_COPY'; primaryText?: string; headline?: string; description?: string }
  | { type: 'SET_CTA'; value: CallToAction }
  | { type: 'SET_AD_DESTINATION_TYPE'; value: AdDestinationType }
  | { type: 'SET_DESTINATION'; url: string; displayLink?: string; urlParameters?: string }
  | { type: 'TOGGLE_ADVANTAGE_CREATIVE'; value: boolean }
  | { type: 'TOGGLE_MULTI_ADVERTISER'; value: boolean }
  | { type: 'SET_TRACKING'; website?: boolean; app?: boolean; offline?: boolean };

/* ────────────────────────────────────────────────────────────────────────────
 * Initial context
 * ──────────────────────────────────────────────────────────────────────────── */

const initialContext: AdsManagerContext = {
  buyingType: 'AUCTION',
  objective: null,
  specialAdCategories: [],
  campaignName: '',
  abTestEnabled: false,
  abTestVariable: null,
  advantagePlusShopping: false,
  advantageCampaignBudget: false,
  campaignBudgetType: 'DAILY',
  campaignBudgetAmount: null,
  campaignBidStrategy: 'LOWEST_COST_WITHOUT_CAP',
  campaignSpendingLimit: null,

  adSetName: '',
  conversionLocation: null,
  pixelId: null,
  conversionEvent: null,
  catalogId: null,
  performanceGoal: null,
  costPerResultGoal: null,
  deliveryType: 'STANDARD',
  frequencyCap: null,
  frequencyDays: null,
  existingCustomerBudgetPct: null,
  dynamicCreative: false,
  adSetBudgetType: 'DAILY',
  adSetBudgetAmount: null,
  adSetBidStrategy: 'LOWEST_COST_WITHOUT_CAP',
  billingEvent: 'IMPRESSIONS',
  scheduleStart: null,
  scheduleEnd: null,
  dayparting: false,
  attributionWindow: '7D_CLICK_1D_VIEW',
  advantageAudience: true,
  customAudiences: [],
  lookalikeAudiences: [],
  excludedAudiences: [],
  locations: [],
  ageMin: 18,
  ageMax: 65,
  gender: 'ALL',
  languages: [],
  detailedTargeting: [],
  detailedTargetingExpansion: true,
  advantagePlacements: true,
  publisherPlatforms: [],
  facebookPositions: [],
  instagramPositions: [],
  messengerPositions: [],
  audienceNetworkPositions: [],
  devicePlatforms: [],

  adName: '',
  partnershipAd: false,
  facebookPageId: null,
  instagramAccountId: null,
  adFormat: null,
  creativeSource: 'MANUAL_UPLOAD',
  mediaAssetIds: [],
  primaryText: '',
  headline: '',
  description: '',
  callToAction: 'LEARN_MORE',
  adDestinationType: null,
  destinationUrl: null,
  displayLink: null,
  urlParameters: null,
  advantageCreativeEnhancements: true,
  multiAdvertiserAds: false,
  trackWebsiteEvents: false,
  trackAppEvents: false,
  trackOfflineEvents: false,
};

/* ────────────────────────────────────────────────────────────────────────────
 * THE OBJECTIVE MATRIX — this is the whole point.
 *
 * In real Facebook the campaign Objective is a master switch: it decides which
 * conversion locations you may pick, and (together with that location) which
 * performance goals and bid strategies exist. These tables encode that matrix
 * from the live Graph API v25.0 behaviour, so the statechart makes the *illegal*
 * combinations literally unreachable — not just "documented".
 * ──────────────────────────────────────────────────────────────────────────── */

/** Which conversion locations the "Where do you want to drive results?" step offers. */
export const LOCATIONS_BY_OBJECTIVE: Record<Objective, ConversionLocation[]> = {
  // Awareness has NO conversion-location step at all — you go straight to a goal.
  OUTCOME_AWARENESS: [],
  OUTCOME_TRAFFIC: ['WEBSITE', 'APP', 'MESSENGER', 'WHATSAPP', 'INSTAGRAM', 'CALLS'],
  OUTCOME_ENGAGEMENT: ['MESSENGER', 'INSTAGRAM', 'WHATSAPP', 'ON_YOUR_AD', 'WEBSITE', 'APP', 'FACEBOOK_PAGE', 'CALLS'],
  OUTCOME_LEADS: ['WEBSITE', 'INSTANT_FORMS', 'MESSENGER', 'INSTAGRAM', 'APP', 'CALLS'],
  // App promotion is FORCED to the App location — there is no choice.
  OUTCOME_APP_PROMOTION: ['APP'],
  OUTCOME_SALES: ['WEBSITE', 'APP', 'WEBSITE_AND_APP', 'MESSENGER', 'WHATSAPP', 'CALLS'],
};

/**
 * Which performance goals (optimization_goal) are valid for a given
 * (objective, conversion location). Verified enum names against Graph API v25.0
 * (e.g. Traffic→Instagram really is `VISIT_INSTAGRAM_PROFILE`, not link clicks).
 */
export function goalsFor(
  objective: Objective,
  location: ConversionLocation | null,
): PerformanceGoal[] {
  switch (objective) {
    case 'OUTCOME_AWARENESS':
      return ['REACH', 'IMPRESSIONS', 'AD_RECALL_LIFT', 'THRUPLAY', 'TWO_SECOND_CONTINUOUS_VIDEO_VIEWS'];

    case 'OUTCOME_TRAFFIC':
      switch (location) {
        case 'WEBSITE': return ['LINK_CLICKS', 'LANDING_PAGE_VIEWS', 'REACH', 'IMPRESSIONS'];
        case 'APP': return ['LINK_CLICKS', 'REACH', 'IMPRESSIONS'];
        case 'MESSENGER':
        case 'WHATSAPP': return ['LINK_CLICKS', 'REACH', 'IMPRESSIONS'];
        case 'INSTAGRAM': return ['VISIT_INSTAGRAM_PROFILE', 'LINK_CLICKS'];
        case 'CALLS': return ['QUALITY_CALL'];
        default: return ['LINK_CLICKS'];
      }

    case 'OUTCOME_ENGAGEMENT':
      switch (location) {
        case 'MESSENGER':
        case 'INSTAGRAM':
        case 'WHATSAPP': return ['CONVERSATIONS', 'LINK_CLICKS'];
        case 'ON_YOUR_AD': return ['THRUPLAY', 'TWO_SECOND_CONTINUOUS_VIDEO_VIEWS', 'POST_ENGAGEMENT', 'REACH', 'IMPRESSIONS', 'EVENT_RESPONSES'];
        case 'WEBSITE': return ['OFFSITE_CONVERSIONS', 'LANDING_PAGE_VIEWS', 'LINK_CLICKS'];
        case 'APP': return ['OFFSITE_CONVERSIONS', 'LINK_CLICKS'];
        case 'FACEBOOK_PAGE': return ['PAGE_LIKES'];
        case 'CALLS': return ['QUALITY_CALL'];
        default: return ['POST_ENGAGEMENT'];
      }

    case 'OUTCOME_LEADS':
      switch (location) {
        case 'WEBSITE': return ['OFFSITE_CONVERSIONS', 'LANDING_PAGE_VIEWS', 'LINK_CLICKS'];
        case 'INSTANT_FORMS': return ['LEAD_GENERATION', 'QUALITY_LEAD'];
        case 'MESSENGER':
        case 'INSTAGRAM': return ['LEAD_GENERATION', 'CONVERSATIONS'];
        case 'APP': return ['OFFSITE_CONVERSIONS'];
        case 'CALLS': return ['QUALITY_CALL'];
        default: return ['LEAD_GENERATION'];
      }

    case 'OUTCOME_APP_PROMOTION':
      // Always the App location.
      return ['APP_INSTALLS', 'APP_INSTALLS_AND_OFFSITE_CONVERSIONS', 'OFFSITE_CONVERSIONS', 'VALUE', 'LINK_CLICKS'];

    case 'OUTCOME_SALES':
      switch (location) {
        case 'WEBSITE': return ['OFFSITE_CONVERSIONS', 'VALUE', 'LANDING_PAGE_VIEWS', 'LINK_CLICKS', 'REACH', 'IMPRESSIONS'];
        case 'APP': return ['OFFSITE_CONVERSIONS', 'VALUE'];
        case 'WEBSITE_AND_APP': return ['OFFSITE_CONVERSIONS', 'VALUE'];
        case 'MESSENGER':
        case 'WHATSAPP': return ['CONVERSATIONS', 'OFFSITE_CONVERSIONS'];
        case 'CALLS': return ['QUALITY_CALL'];
        default: return ['OFFSITE_CONVERSIONS'];
      }
  }
}

/**
 * Which Call-To-Action buttons the ad UI offers — driven by the conversion
 * location (Facebook only lets you pick a CTA that matches where the ad goes).
 * `null` location = Awareness (no conversion location).
 */
export function ctasFor(location: ConversionLocation | null): CallToAction[] {
  switch (location) {
    case 'WEBSITE':
    case 'WEBSITE_AND_APP':
      return ['NO_BUTTON', 'LEARN_MORE', 'SHOP_NOW', 'SIGN_UP', 'SUBSCRIBE', 'DOWNLOAD', 'BOOK_TRAVEL', 'GET_OFFER', 'GET_QUOTE', 'CONTACT_US', 'APPLY_NOW', 'BUY_NOW', 'ORDER_NOW', 'SEE_MENU', 'GET_DIRECTIONS', 'REQUEST_TIME', 'LISTEN_NOW', 'WATCH_MORE', 'DONATE_NOW'];
    case 'APP':
      return ['INSTALL_APP', 'USE_APP', 'PLAY_GAME', 'DOWNLOAD', 'SHOP_NOW', 'BOOK_TRAVEL', 'LISTEN_NOW', 'LEARN_MORE'];
    case 'MESSENGER':
    case 'INSTAGRAM':
      return ['SEND_MESSAGE', 'LEARN_MORE', 'SHOP_NOW', 'GET_QUOTE'];
    case 'WHATSAPP':
      return ['WHATSAPP_MESSAGE', 'SEND_MESSAGE'];
    case 'CALLS':
      return ['CALL_NOW'];
    case 'INSTANT_FORMS':
    case 'ON_YOUR_AD':
      return ['SIGN_UP', 'LEARN_MORE', 'APPLY_NOW', 'GET_QUOTE', 'SUBSCRIBE', 'GET_OFFER', 'DOWNLOAD', 'BOOK_TRAVEL', 'REQUEST_TIME'];
    case 'FACEBOOK_PAGE':
      return ['LIKE_PAGE', 'FOLLOW_PAGE'];
    default: // Awareness — no conversion location
      return ['NO_BUTTON', 'LEARN_MORE', 'SHOP_NOW', 'WATCH_MORE', 'GET_DIRECTIONS', 'CALL_NOW', 'SEND_MESSAGE', 'BOOK_TRAVEL'];
  }
}

/**
 * Attribution windows offered depend on the optimization goal: view-through
 * windows only exist for conversion/value goals; click-only goals get click
 * windows; awareness/reach goals have no attribution setting at all.
 */
export function attributionFor(goal: PerformanceGoal | null): AttributionWindow[] {
  switch (goal) {
    case 'OFFSITE_CONVERSIONS':
    case 'VALUE':
    case 'APP_INSTALLS_AND_OFFSITE_CONVERSIONS':
      return ['1D_CLICK', '7D_CLICK', '1D_CLICK_1D_VIEW', '7D_CLICK_1D_VIEW'];
    case 'LEAD_GENERATION':
    case 'QUALITY_LEAD':
    case 'LANDING_PAGE_VIEWS':
    case 'LINK_CLICKS':
    case 'APP_INSTALLS':
      return ['1D_CLICK', '7D_CLICK', '1D_CLICK_1D_VIEW'];
    default: // reach / impressions / video / engagement — no attribution choice
      return [];
  }
}

/** Every standard pixel conversion event the UI lists (order = UI order). */
export const CONVERSION_EVENTS: ConversionEvent[] = [
  'PURCHASE', 'LEAD', 'COMPLETE_REGISTRATION', 'ADD_TO_CART', 'ADD_PAYMENT_INFO', 'INITIATE_CHECKOUT',
  'ADD_TO_WISHLIST', 'SEARCH', 'VIEW_CONTENT', 'CONTACT', 'SUBSCRIBE', 'START_TRIAL', 'SUBMIT_APPLICATION',
  'DONATE', 'SCHEDULE', 'FIND_LOCATION', 'CUSTOMIZE_PRODUCT',
];

/** Formats that require a product catalog to be selected. */
const CATALOG_FORMATS: AdFormat[] = ['COLLECTION'];

/* ────────────────────────────────────────────────────────────────────────────
 * The machine
 * ──────────────────────────────────────────────────────────────────────────── */

export const adsManagerMachine = setup({
  types: {
    context: {} as AdsManagerContext,
    events: {} as AdsManagerEvent,
  },
  guards: {
    // ── Objective / buying-type routing ──────────────────────────────────
    isAwareness: ({ context }) => context.objective === 'OUTCOME_AWARENESS',
    isAppPromotion: ({ context }) => context.objective === 'OUTCOME_APP_PROMOTION',
    isReservation: ({ context }) => context.buyingType === 'RESERVATION',
    objectiveChosen: ({ context }) => context.objective !== null,

    /**
     * THE gate: is the conversion location the user just clicked actually
     * offered by the chosen objective? Illegal picks are rejected — this is
     * what makes "objective affects everything downstream" true in the graph.
     */
    locationAllowedForObjective: ({ context, event }) =>
      event.type === 'CHOOSE_CONVERSION_LOCATION' &&
      context.objective !== null &&
      LOCATIONS_BY_OBJECTIVE[context.objective].includes(event.value),

    /** Is the performance goal valid for the current (objective, location)? */
    goalAllowed: ({ context, event }) =>
      event.type === 'SET_PERFORMANCE_GOAL' &&
      context.objective !== null &&
      goalsFor(context.objective, context.conversionLocation).includes(event.value),

    /** ROAS bidding (`LOWEST_COST_WITH_MIN_ROAS`) only exists when optimising for VALUE. */
    bidStrategyAllowed: ({ context, event }) =>
      event.type !== 'SET_AD_SET_BID_STRATEGY' ||
      event.value !== 'LOWEST_COST_WITH_MIN_ROAS' ||
      context.performanceGoal === 'VALUE',

    /** Advantage+ Shopping Campaign — a distinct, near-automatic Sales-only flow. */
    isASC: ({ context }) => context.objective === 'OUTCOME_SALES' && context.advantagePlusShopping,

    /** The A/B-test toggle only lets you pick a variable to split on once enabled. */
    ascAvailable: ({ context }) => context.objective === 'OUTCOME_SALES',

    /** Frequency cap only exists for Awareness/Reach goals and Reservation buys. */
    frequencyCapAvailable: ({ context }) =>
      context.buyingType === 'RESERVATION' ||
      context.objective === 'OUTCOME_AWARENESS' ||
      context.performanceGoal === 'REACH',

    /** Accelerated delivery (pacing) only for Reservation / reach-with-bid-cap. */
    acceleratedAllowed: ({ context, event }) =>
      event.type !== 'SET_DELIVERY_TYPE' ||
      event.value !== 'ACCELERATED' ||
      context.buyingType === 'RESERVATION',

    /** Is the chosen attribution window valid for the current performance goal? */
    attributionAllowed: ({ context, event }) =>
      event.type === 'SET_ATTRIBUTION' &&
      attributionFor(context.performanceGoal).includes(event.value),

    /** Is the chosen CTA valid for the current conversion location? */
    ctaAllowed: ({ context, event }) =>
      event.type === 'SET_CTA' && ctasFor(context.conversionLocation).includes(event.value),

    /** Collection format (and catalog creative source) require a catalog. */
    needsCatalog: ({ context }) =>
      context.creativeSource === 'CATALOG' ||
      (context.adFormat !== null && CATALOG_FORMATS.includes(context.adFormat)),

    /** Budget lives on the campaign only when Advantage campaign budget is ON. */
    budgetOnCampaign: ({ context }) => context.advantageCampaignBudget,
    budgetOnAdSet: ({ context }) => !context.advantageCampaignBudget,

    /** A pixel/dataset is only required for website/app style conversions. */
    needsPixel: ({ context }) =>
      context.conversionLocation === 'WEBSITE' ||
      context.conversionLocation === 'WEBSITE_AND_APP' ||
      context.conversionLocation === 'APP',

    /**
     * Special ad categories (Credit / Employment / Housing / Social issues)
     * legally strip detailed targeting, Lookalikes and lock age/gender/location.
     */
    targetingRestricted: ({ context }) =>
      context.specialAdCategories.some((c) => c !== 'NONE') &&
      context.specialAdCategories.length > 0,

    usingManualPlacements: ({ context }) => !context.advantagePlacements,
    usingManualAudience: ({ context }) => !context.advantageAudience,
    lifetimeBudget: ({ context }) =>
      (context.advantageCampaignBudget ? context.campaignBudgetType : context.adSetBudgetType) ===
      'LIFETIME',
  },
  actions: {
    reset: assign(() => ({ ...initialContext })),
    /** Commit the (already objective-validated) conversion location. */
    assignLocation: assign({
      conversionLocation: ({ context, event }) =>
        event.type === 'CHOOSE_CONVERSION_LOCATION' ? event.value : context.conversionLocation,
    }),
    forceAppLocation: assign({ conversionLocation: 'APP' as ConversionLocation }),
    forceWebsiteForAsc: assign({ conversionLocation: 'WEBSITE' as ConversionLocation }),
    /** Commit the (already validated) performance goal. */
    assignGoal: assign({
      performanceGoal: ({ context, event }) =>
        event.type === 'SET_PERFORMANCE_GOAL' ? event.value : context.performanceGoal,
    }),
    assignBid: assign({
      adSetBidStrategy: ({ context, event }) =>
        event.type === 'SET_AD_SET_BID_STRATEGY' ? event.value : context.adSetBidStrategy,
      costPerResultGoal: ({ context, event }) =>
        event.type === 'SET_AD_SET_BID_STRATEGY' ? event.costPerResult ?? null : context.costPerResultGoal,
    }),
    assignAttribution: assign({
      attributionWindow: ({ context, event }) =>
        event.type === 'SET_ATTRIBUTION' ? event.value : context.attributionWindow,
    }),
    assignCta: assign({
      callToAction: ({ context, event }) =>
        event.type === 'SET_CTA' ? event.value : context.callToAction,
    }),
  },
}).createMachine({
  id: 'metaAdsManager',
  description:
    'The Meta Ads Manager campaign-creation UI, modelled as one state machine spanning Campaign → Ad set → Ad. Guards on `objective` encode which downstream options exist.',
  context: initialContext,
  initial: 'campaign',
  on: {
    RESET: { target: '.campaign', actions: 'reset' },
  },
  states: {
    /* ══════════════════════════════════════════════════════════════════════
     * LEVEL 1 — CAMPAIGN
     * ══════════════════════════════════════════════════════════════════════ */
    campaign: {
      description:
        'Campaign level. You commit to a buying type, an objective (which locks in most later options) and a special-ad-category declaration before you can touch anything else.',
      initial: 'buyingType',
      states: {
        buyingType: {
          description:
            'Auction (self-serve, what everyone uses) vs Reservation (fixed CPM, predictable reach — hides most optimisation controls).',
          on: {
            SET_BUYING_TYPE: {
              actions: assign({ buyingType: ({ event }) => event.value }),
            },
            NEXT: 'objective',
          },
        },

        /* Objective is modelled as 6 EXPLICIT sibling states so the fork is
           visible in the graph — this single choice is the root of most of the
           Ads Manager's conditional complexity. */
        objective: {
          description:
            'Choose ONE outcome (ODAX). This is the most consequential click in the whole tool: it decides which conversion locations, performance goals, optimisation events and even ad formats you are allowed later.',
          on: {
            CHOOSE_OBJECTIVE: [
              { guard: ({ event }) => event.value === 'OUTCOME_AWARENESS', target: 'objectiveAwareness', actions: assign({ objective: 'OUTCOME_AWARENESS' }) },
              { guard: ({ event }) => event.value === 'OUTCOME_TRAFFIC', target: 'objectiveTraffic', actions: assign({ objective: 'OUTCOME_TRAFFIC' }) },
              { guard: ({ event }) => event.value === 'OUTCOME_ENGAGEMENT', target: 'objectiveEngagement', actions: assign({ objective: 'OUTCOME_ENGAGEMENT' }) },
              { guard: ({ event }) => event.value === 'OUTCOME_LEADS', target: 'objectiveLeads', actions: assign({ objective: 'OUTCOME_LEADS' }) },
              { guard: ({ event }) => event.value === 'OUTCOME_APP_PROMOTION', target: 'objectiveAppPromotion', actions: assign({ objective: 'OUTCOME_APP_PROMOTION' }) },
              { guard: ({ event }) => event.value === 'OUTCOME_SALES', target: 'objectiveSales', actions: assign({ objective: 'OUTCOME_SALES' }) },
            ],
          },
        },
        objectiveAwareness: { description: 'OUTCOME_AWARENESS — reach, brand awareness, video views, store location awareness.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },
        objectiveTraffic: { description: 'OUTCOME_TRAFFIC — link clicks / landing page views to a website, app, Instagram profile, Messenger, WhatsApp or calls.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },
        objectiveEngagement: { description: 'OUTCOME_ENGAGEMENT — messages, video views, post engagement, page likes, event responses, conversions.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },
        objectiveLeads: { description: 'OUTCOME_LEADS — instant forms, Messenger, calls, website conversions, app signups.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },
        objectiveAppPromotion: { description: 'OUTCOME_APP_PROMOTION — app installs and in-app events. Forces the App conversion location.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },
        objectiveSales: { description: 'OUTCOME_SALES — website/app conversions, catalog sales, Messenger/WhatsApp, calls. Unlocks value optimisation & ROAS bidding.', on: { CHOOSE_OBJECTIVE: '#reselect', NEXT: 'specialAdCategory' } },

        // convenience: allow re-picking the objective from any objective state
        reselect: {
          id: 'reselect',
          always: 'objective',
        },

        specialAdCategory: {
          description:
            'Legally-required declaration. Selecting Credit, Employment, Housing, or Social Issues/Elections/Politics DISABLES detailed targeting, narrows age/gender/location and blocks Lookalikes — a huge silent behaviour change.',
          on: {
            SET_SPECIAL_AD_CATEGORIES: {
              actions: assign({ specialAdCategories: ({ event }) => event.value }),
            },
            NEXT: 'campaignDetails',
            BACK: 'objective',
          },
        },

        campaignDetails: {
          description:
            'Campaign name; optional A/B test (with the variable it splits on: creative / audience / placement / delivery optimisation / product set); the Sales-only "Advantage+ Shopping Campaign" switch; the campaign spending limit; and the pivotal "Advantage campaign budget" toggle.',
          on: {
            SET_CAMPAIGN_NAME: { actions: assign({ campaignName: ({ event }) => event.value }) },
            TOGGLE_AB_TEST: {
              actions: assign({
                abTestEnabled: ({ event }) => event.type === 'TOGGLE_AB_TEST' ? event.value : false,
                abTestVariable: ({ event, context }) => event.type === 'TOGGLE_AB_TEST' ? event.variable ?? context.abTestVariable : context.abTestVariable,
              }),
            },
            TOGGLE_ADVANTAGE_SHOPPING: {
              // Advantage+ Shopping is only offered on the Sales objective.
              guard: 'ascAvailable',
              actions: assign({ advantagePlusShopping: ({ event }) => event.type === 'TOGGLE_ADVANTAGE_SHOPPING' ? event.value : false }),
            },
            TOGGLE_ADVANTAGE_CAMPAIGN_BUDGET: { actions: assign({ advantageCampaignBudget: ({ event }) => event.value }) },
            SET_CAMPAIGN_SPENDING_LIMIT: { actions: assign({ campaignSpendingLimit: ({ event }) => event.value }) },
            NEXT: [
              { guard: 'budgetOnCampaign', target: 'campaignBudget' },
              { target: 'campaignDone' },
            ],
            BACK: 'specialAdCategory',
          },
        },

        campaignBudget: {
          description:
            'Only shown when Advantage campaign budget is ON. Budget + bid strategy live HERE and Meta distributes across ad sets automatically — which is exactly why the same fields vanish from the ad set level.',
          on: {
            SET_CAMPAIGN_BUDGET: {
              actions: assign({
                campaignBudgetType: ({ event }) => event.budgetType,
                campaignBudgetAmount: ({ event }) => event.amount,
              }),
            },
            SET_CAMPAIGN_BID_STRATEGY: { actions: assign({ campaignBidStrategy: ({ event }) => event.value }) },
            NEXT: 'campaignDone',
            BACK: 'campaignDetails',
          },
        },

        campaignDone: {
          type: 'final',
          description: 'Campaign configured. Proceed to the ad set.',
        },
      },
      onDone: 'adSet',
    },

    /* ══════════════════════════════════════════════════════════════════════
     * LEVEL 2 — AD SET
     * The most confusing level: conversion location & performance goal are
     * gated by the campaign objective, and half the budget UI appears or
     * disappears depending on the Advantage-campaign-budget toggle three
     * screens earlier.
     * ══════════════════════════════════════════════════════════════════════ */
    adSet: {
      description:
        'Ad set level: where, how and to whom the ad set is optimised & delivered. Options here are gated by the campaign Objective and by the Advantage campaign budget toggle.',
      initial: 'route',
      states: {
        /* Transient router: the objective decides how you even ENTER the ad set. */
        route: {
          description:
            'Not a screen — encodes how the objective/campaign type changes the entry point: Advantage+ Shopping is one automated ad set; Reservation is a fixed-CPM flow; Awareness has no conversion-location step; App promotion forces the App location.',
          always: [
            { guard: 'isASC', target: 'ascAdSet', actions: 'forceWebsiteForAsc' },
            { guard: 'isReservation', target: 'reservationDelivery' },
            { guard: 'isAwareness', target: 'performanceGoal' },
            { guard: 'isAppPromotion', target: 'dataset', actions: 'forceAppLocation' },
            { target: 'conversionLocation' },
          ],
        },

        /* Advantage+ Shopping Campaign: near-fully automated. One ad set: catalog +
           pixel, Advantage+ audience, all placements, existing/new customer budget split. */
        ascAdSet: {
          description:
            'ADVANTAGE+ SHOPPING (Sales only). Almost everything is automated: no conversion-location choice, Advantage+ audience & placements are forced, optimisation is Conversions/Value. You only set the pixel + catalog and the % of budget reserved for existing customers.',
          entry: assign({
            performanceGoal: 'OFFSITE_CONVERSIONS' as PerformanceGoal,
            advantageAudience: true,
            advantagePlacements: true,
          }),
          on: {
            SET_PIXEL: {
              actions: assign({ pixelId: ({ event }) => event.pixelId, conversionEvent: ({ event }) => event.event }),
            },
            SET_CATALOG: { actions: assign({ catalogId: ({ event }) => event.catalogId }) },
            SET_EXISTING_CUSTOMER_BUDGET: {
              actions: assign({ existingCustomerBudgetPct: ({ event }) => event.type === 'SET_EXISTING_CUSTOMER_BUDGET' ? event.pct : null }),
            },
            SET_AD_SET_BUDGET: {
              actions: assign({ adSetBudgetType: ({ event }) => event.budgetType, adSetBudgetAmount: ({ event }) => event.amount }),
            },
            NEXT: 'adSetDone',
          },
        },

        /* Reservation buying type: predictable CPM/CPP, reach & frequency only. */
        reservationDelivery: {
          description:
            'RESERVATION only. No auction optimisation: you buy predictable reach at a fixed CPM/CPP, set a frequency cap and a hard schedule. Performance goal is locked to Reach.',
          entry: assign({ performanceGoal: 'REACH' as PerformanceGoal, adSetBidStrategy: 'LOWEST_COST_WITHOUT_CAP' as BidStrategy }),
          on: {
            SET_SCHEDULE: {
              actions: assign({ scheduleStart: ({ event }) => event.start, scheduleEnd: ({ event }) => event.end }),
            },
            SET_FREQUENCY_CAP: {
              guard: 'frequencyCapAvailable',
              actions: assign({
                frequencyCap: ({ event }) => event.type === 'SET_FREQUENCY_CAP' ? event.impressions : null,
                frequencyDays: ({ event }) => event.type === 'SET_FREQUENCY_CAP' ? event.days : null,
              }),
            },
            SET_DELIVERY_TYPE: {
              guard: 'acceleratedAllowed',
              actions: assign({ deliveryType: ({ event }) => event.type === 'SET_DELIVERY_TYPE' ? event.value : 'STANDARD' }),
            },
            SET_AD_SET_BUDGET: {
              actions: assign({ adSetBudgetType: ({ event }) => event.budgetType, adSetBudgetAmount: ({ event }) => event.amount }),
            },
            NEXT: 'audienceAndPlacements',
          },
        },

        conversionLocation: {
          description:
            'CONVERSION LOCATION — "Where do you want to drive results?". Each CHOOSE edge is guarded by `locationAllowedForObjective`, so only the locations THIS objective offers are reachable (Traffic: Website/App/IG/Messenger/WhatsApp/Calls; Leads: Website/Instant forms/Messenger/IG/App/Calls; Sales: Website/App/Both/Messenger/WhatsApp/Calls). This is the screen most people get lost on.',
          on: {
            // The objective gate: illegal locations are simply rejected (no valid guard).
            CHOOSE_CONVERSION_LOCATION: {
              guard: 'locationAllowedForObjective',
              actions: 'assignLocation',
            },
            NEXT: [
              { guard: 'needsPixel', target: 'dataset' },
              { target: 'performanceGoal' },
            ],
          },
        },

        dataset: {
          description:
            'Pixel / dataset + conversion event (one of the 17 standard events: Purchase, Lead, Complete registration, Add to cart, Initiate checkout, …), plus an optional product catalog. Only appears for Website / App / Website-and-app conversion locations. Missing/misconfigured pixel here silently caps delivery.',
          on: {
            SET_PIXEL: {
              actions: assign({
                pixelId: ({ event }) => event.pixelId,
                conversionEvent: ({ event }) => event.event,
              }),
            },
            SET_CATALOG: { actions: assign({ catalogId: ({ event }) => event.catalogId }) },
            NEXT: 'performanceGoal',
            BACK: 'conversionLocation',
          },
        },

        performanceGoal: {
          description:
            'PERFORMANCE GOAL (optimization_goal). The single SET_PERFORMANCE_GOAL edge is guarded by `goalAllowed`, which consults goalsFor(objective, conversionLocation) — so e.g. VALUE only accepts under Sales/App, VISIT_INSTAGRAM_PROFILE only under Traffic→Instagram, PAGE_LIKES only under Engagement→Facebook Page. Picking a goal you have no data for is the classic mistake this makes visible.',
          on: {
            SET_PERFORMANCE_GOAL: {
              guard: 'goalAllowed',
              actions: 'assignGoal',
            },
            NEXT: 'optimizationAndDelivery',
            BACK: 'conversionLocation',
          },
        },

        optimizationAndDelivery: {
          description:
            'Bid strategy + billing event + attribution window + delivery type + (for reach goals) a frequency cap. Each is gated: bid ROAS needs a VALUE goal (`bidStrategyAllowed`); the attribution window must match the goal (`attributionAllowed` — view-through only for conversion/value goals, none for reach); accelerated delivery needs Reservation (`acceleratedAllowed`); frequency cap needs a reach goal (`frequencyCapAvailable`).',
          on: {
            SET_AD_SET_BID_STRATEGY: {
              guard: 'bidStrategyAllowed',
              actions: 'assignBid',
            },
            SET_BILLING_EVENT: { actions: assign({ billingEvent: ({ event }) => event.value }) },
            SET_ATTRIBUTION: {
              guard: 'attributionAllowed',
              actions: 'assignAttribution',
            },
            SET_DELIVERY_TYPE: {
              guard: 'acceleratedAllowed',
              actions: assign({ deliveryType: ({ event }) => event.type === 'SET_DELIVERY_TYPE' ? event.value : 'STANDARD' }),
            },
            SET_FREQUENCY_CAP: {
              guard: 'frequencyCapAvailable',
              actions: assign({
                frequencyCap: ({ event }) => event.type === 'SET_FREQUENCY_CAP' ? event.impressions : null,
                frequencyDays: ({ event }) => event.type === 'SET_FREQUENCY_CAP' ? event.days : null,
              }),
            },
            NEXT: [
              { guard: 'budgetOnAdSet', target: 'budgetAndSchedule' },
              { target: 'audienceAndPlacements' },
            ],
            BACK: 'performanceGoal',
          },
        },

        budgetAndSchedule: {
          description:
            'Only present when Advantage campaign budget is OFF. Daily vs Lifetime budget; schedule; and — only with a Lifetime budget — day-parting ("Run ads on a schedule").',
          on: {
            SET_AD_SET_BUDGET: {
              actions: assign({
                adSetBudgetType: ({ event }) => event.budgetType,
                adSetBudgetAmount: ({ event }) => event.amount,
              }),
            },
            SET_SCHEDULE: {
              actions: assign({
                scheduleStart: ({ event }) => event.start,
                scheduleEnd: ({ event }) => event.end,
              }),
            },
            TOGGLE_DAYPARTING: {
              guard: 'lifetimeBudget',
              actions: assign({ dayparting: ({ event }) => event.value }),
            },
            NEXT: 'audienceAndPlacements',
            BACK: 'optimizationAndDelivery',
          },
        },

        /* Audience, placements are configured together on one screen → parallel. */
        audienceAndPlacements: {
          type: 'parallel',
          description:
            'Audience and Placements are configured simultaneously on the same screen. Both default to an "Advantage+" automatic mode that hides all the manual controls.',
          states: {
            audience: {
              initial: 'advantageOrOriginal',
              description: 'WHO sees the ad.',
              states: {
                advantageOrOriginal: {
                  description:
                    'Advantage+ audience (Meta picks, you only give hints) vs Original audiences (you control locations/age/gender/detailed targeting). Toggling this reshapes the entire panel. And if a Special Ad Category was declared, the manual panel is the RESTRICTED one.',
                  on: {
                    TOGGLE_ADVANTAGE_AUDIENCE: { actions: assign({ advantageAudience: ({ event }) => event.value }) },
                    NEXT: [
                      { guard: 'targetingRestricted', target: 'restrictedAudience' },
                      { guard: 'usingManualAudience', target: 'originalAudience' },
                      { target: 'advantageAudience' },
                    ],
                  },
                },
                restrictedAudience: {
                  description:
                    'SPECIAL AD CATEGORY audience: the law (US) forces this. No detailed targeting, no Lookalikes, no custom audiences based on engagement; age locked to 18–65, gender locked to All, location is broadened. Only geography & language remain.',
                  on: {
                    SET_DEMOGRAPHICS: {
                      // age & gender are ignored here — locked by policy.
                      actions: assign({
                        locations: ({ event, context }) => event.locations ?? context.locations,
                        languages: ({ event, context }) => event.languages ?? context.languages,
                        ageMin: 18,
                        ageMax: 65,
                        gender: 'ALL',
                      }),
                    },
                    TOGGLE_ADVANTAGE_AUDIENCE: { target: 'advantageOrOriginal', actions: assign({ advantageAudience: ({ event }) => event.value }) },
                  },
                },
                advantageAudience: {
                  description: 'Advantage+ audience: you may only supply optional audience "suggestions" and exclusions.',
                  on: {
                    SET_AUDIENCE: { actions: assign({ customAudiences: ({ event }) => event.custom ?? [], excludedAudiences: ({ event }) => event.excluded ?? [] }) },
                    TOGGLE_ADVANTAGE_AUDIENCE: { target: 'advantageOrOriginal', actions: assign({ advantageAudience: ({ event }) => event.value }) },
                  },
                },
                originalAudience: {
                  description: 'Full manual control: custom/lookalike audiences, locations, age, gender, languages, detailed targeting (+ its own Advantage expansion toggle).',
                  on: {
                    SET_AUDIENCE: {
                      actions: assign({
                        customAudiences: ({ event, context }) => event.custom ?? context.customAudiences,
                        lookalikeAudiences: ({ event, context }) => event.lookalike ?? context.lookalikeAudiences,
                        excludedAudiences: ({ event, context }) => event.excluded ?? context.excludedAudiences,
                      }),
                    },
                    SET_DEMOGRAPHICS: {
                      actions: assign({
                        ageMin: ({ event, context }) => event.ageMin ?? context.ageMin,
                        ageMax: ({ event, context }) => event.ageMax ?? context.ageMax,
                        gender: ({ event, context }) => event.gender ?? context.gender,
                        locations: ({ event, context }) => event.locations ?? context.locations,
                        languages: ({ event, context }) => event.languages ?? context.languages,
                      }),
                    },
                    SET_DETAILED_TARGETING: { actions: assign({ detailedTargeting: ({ event }) => event.interests }) },
                    TOGGLE_DETAILED_TARGETING_EXPANSION: { actions: assign({ detailedTargetingExpansion: ({ event }) => event.value }) },
                    TOGGLE_ADVANTAGE_AUDIENCE: { target: 'advantageOrOriginal', actions: assign({ advantageAudience: ({ event }) => event.value }) },
                  },
                },
              },
            },
            placements: {
              initial: 'advantageOrManual',
              description: 'WHERE the ad appears.',
              states: {
                advantageOrManual: {
                  description: 'Advantage+ placements (automatic across all surfaces) vs Manual placements.',
                  on: {
                    TOGGLE_ADVANTAGE_PLACEMENTS: { actions: assign({ advantagePlacements: ({ event }) => event.value }) },
                    NEXT: [
                      { guard: 'usingManualPlacements', target: 'manualPlacements' },
                      { target: 'advantagePlacements' },
                    ],
                  },
                },
                advantagePlacements: {
                  description: 'Meta auto-selects Facebook, Instagram, Threads, Messenger and Audience Network positions. Nothing to configure.',
                  type: 'final',
                },
                manualPlacements: {
                  description:
                    'Pick device types, publisher platforms (facebook / instagram / audience_network / messenger / threads) and per-platform positions (feed, story, reels, marketplace, search, in-stream, explore, right column, …).',
                  on: {
                    SET_PLACEMENTS: {
                      actions: assign({
                        devicePlatforms: ({ event, context }) => event.devices ?? context.devicePlatforms,
                        publisherPlatforms: ({ event, context }) => event.publisherPlatforms ?? context.publisherPlatforms,
                        facebookPositions: ({ event, context }) => event.facebook ?? context.facebookPositions,
                        instagramPositions: ({ event, context }) => event.instagram ?? context.instagramPositions,
                        messengerPositions: ({ event, context }) => event.messenger ?? context.messengerPositions,
                        audienceNetworkPositions: ({ event, context }) => event.audienceNetwork ?? context.audienceNetworkPositions,
                      }),
                    },
                  },
                },
              },
            },
          },
          on: {
            NEXT: 'adSetDone',
            BACK: 'optimizationAndDelivery',
          },
        },

        adSetDone: { type: 'final', description: 'Ad set configured. Proceed to the ad.' },
      },
      onDone: 'ad',
      on: {
        SET_AD_SET_NAME: { actions: assign({ adSetName: ({ event }) => event.value }) },
        // "Dynamic creative" (flexible format) is an ad-set-level switch that
        // changes how the ad below is built (many assets → auto-combinations).
        TOGGLE_DYNAMIC_CREATIVE: { actions: assign({ dynamicCreative: ({ event }) => event.type === 'TOGGLE_DYNAMIC_CREATIVE' ? event.value : false }) },
      },
    },

    /* ══════════════════════════════════════════════════════════════════════
     * LEVEL 3 — AD (the creative)
     * ══════════════════════════════════════════════════════════════════════ */
    ad: {
      description:
        'Ad level: the creative itself — identity, format, media, copy, destination, call-to-action, Advantage+ enhancements and tracking.',
      initial: 'identity',
      states: {
        identity: {
          description:
            'Which Facebook Page (mandatory) and Instagram account (optional) the ad is published as. Also the "Partnership ad" / branded-content toggle.',
          on: {
            SET_IDENTITY: {
              actions: assign({
                facebookPageId: ({ event }) => event.pageId,
                instagramAccountId: ({ event }) => event.instagramId,
              }),
            },
            TOGGLE_PARTNERSHIP_AD: { actions: assign({ partnershipAd: ({ event }) => event.value }) },
            NEXT: 'format',
          },
        },
        format: {
          description:
            'Ad format: Single image or video, Carousel (2–10 cards), or Collection (cover + catalog / Instant Experience). Creative source Manual vs Catalog. Format constrains which media & copy fields exist.',
          on: {
            CHOOSE_FORMAT: { actions: assign({ adFormat: ({ event }) => event.value }) },
            SET_CREATIVE_SOURCE: { actions: assign({ creativeSource: ({ event }) => event.value }) },
            SET_CATALOG: { actions: assign({ catalogId: ({ event }) => event.catalogId }) },
            // Collection format / Catalog source require a catalog first.
            NEXT: [
              { guard: 'needsCatalog', target: 'catalog' },
              { target: 'creative' },
            ],
            BACK: 'identity',
          },
        },
        catalog: {
          description:
            'Only for Collection format or the Catalog creative source: pick the product catalog (and product set). Without it those formats cannot be published.',
          on: {
            SET_CATALOG: { actions: assign({ catalogId: ({ event }) => event.catalogId }) },
            NEXT: 'creative',
            BACK: 'format',
          },
        },
        creative: {
          description:
            'Media (uploaded assets or catalog) + Primary text / Headline / Description + Advantage+ creative enhancements (auto-crops, music, brightness, text variations — applied without asking).',
          on: {
            SET_MEDIA: { actions: assign({ mediaAssetIds: ({ event }) => event.assetIds }) },
            SET_COPY: {
              actions: assign({
                primaryText: ({ event, context }) => event.primaryText ?? context.primaryText,
                headline: ({ event, context }) => event.headline ?? context.headline,
                description: ({ event, context }) => event.description ?? context.description,
              }),
            },
            TOGGLE_ADVANTAGE_CREATIVE: { actions: assign({ advantageCreativeEnhancements: ({ event }) => event.value }) },
            TOGGLE_MULTI_ADVERTISER: { actions: assign({ multiAdvertiserAds: ({ event }) => event.value }) },
            NEXT: 'destinationAndCta',
            BACK: 'format',
          },
        },
        destinationAndCta: {
          description:
            'Destination type (Website / App deeplink / Instant form / Messenger / Instagram / WhatsApp / Phone call / Facebook event), the URL (or deeplink), optional display link + URL parameters (UTMs), and the Call-to-action button. The CTA edge is guarded by `ctaAllowed`: only buttons valid for the conversion location are accepted (e.g. Call Now needs Calls, WhatsApp Message needs WhatsApp, Like Page needs the Facebook Page location).',
          on: {
            SET_AD_DESTINATION_TYPE: {
              actions: assign({ adDestinationType: ({ event }) => event.type === 'SET_AD_DESTINATION_TYPE' ? event.value : null }),
            },
            SET_DESTINATION: {
              actions: assign({
                destinationUrl: ({ event }) => event.url,
                displayLink: ({ event, context }) => event.displayLink ?? context.displayLink,
                urlParameters: ({ event, context }) => event.urlParameters ?? context.urlParameters,
              }),
            },
            SET_CTA: {
              guard: 'ctaAllowed',
              actions: 'assignCta',
            },
            NEXT: 'tracking',
            BACK: 'creative',
          },
        },
        tracking: {
          description:
            'Tracking: which datasets record conversions from this ad — website events (pixel), app events (SDK), offline events. Easy to leave off and then wonder why nothing is attributed.',
          on: {
            SET_TRACKING: {
              actions: assign({
                trackWebsiteEvents: ({ event, context }) => event.website ?? context.trackWebsiteEvents,
                trackAppEvents: ({ event, context }) => event.app ?? context.trackAppEvents,
                trackOfflineEvents: ({ event, context }) => event.offline ?? context.trackOfflineEvents,
              }),
            },
            NEXT: 'adDone',
            BACK: 'destinationAndCta',
          },
        },
        adDone: { type: 'final', description: 'Ad configured. Ready to review.' },
      },
      onDone: 'reviewAndPublish',
      on: {
        SET_AD_NAME: { actions: assign({ adName: ({ event }) => event.value }) },
      },
    },

    /* ══════════════════════════════════════════════════════════════════════
     * REVIEW & PUBLISH
     * ══════════════════════════════════════════════════════════════════════ */
    reviewAndPublish: {
      description: 'Final review across all three levels. Publish (goes to review), Save as draft, or start over.',
      on: {
        PUBLISH: 'published',
        SAVE_DRAFT: 'draft',
        BACK: 'ad',
      },
    },
    published: {
      type: 'final',
      description: 'Submitted to Meta for review. Ads typically enter "In review" then "Active".',
    },
    draft: {
      description: 'Saved as a draft — nothing spends until you publish.',
      on: { PUBLISH: 'published', RESET: { target: 'campaign', actions: 'reset' } },
    },
  },
});

export default adsManagerMachine;
