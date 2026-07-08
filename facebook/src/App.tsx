import { useMemo } from 'react';
import { useMachine } from '@xstate/react';
import { createBrowserInspector } from '@statelyai/inspect';
import { adsManagerMachine, type AdsManagerEvent } from './adsManagerMachine';

/**
 * Live driver for the Ads Manager statechart.
 *
 * `createBrowserInspector()` opens the Stately inspector in a new tab and streams
 * every transition to it — so as you click the buttons below, you watch the
 * confusing Ads Manager flow light up node-by-node in the visualiser.
 */
const inspector = createBrowserInspector({
  // autoStart opens the inspector tab as soon as the app boots
  autoStart: true,
});

/** Representative sample payloads so every branch is reachable with one click. */
const PRESETS: { label: string; group: string; event: AdsManagerEvent }[] = [
  // navigation
  { group: 'Navigate', label: '▶ NEXT', event: { type: 'NEXT' } },
  { group: 'Navigate', label: '◀ BACK', event: { type: 'BACK' } },
  { group: 'Navigate', label: '⟳ RESET', event: { type: 'RESET' } },
  { group: 'Navigate', label: 'PUBLISH', event: { type: 'PUBLISH' } },
  { group: 'Navigate', label: 'SAVE_DRAFT', event: { type: 'SAVE_DRAFT' } },

  // campaign
  { group: 'Campaign', label: 'Buying: Auction', event: { type: 'SET_BUYING_TYPE', value: 'AUCTION' } },
  { group: 'Campaign', label: 'Buying: Reservation', event: { type: 'SET_BUYING_TYPE', value: 'RESERVATION' } },
  { group: 'Campaign', label: 'Objective: Awareness', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_AWARENESS' } },
  { group: 'Campaign', label: 'Objective: Traffic', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_TRAFFIC' } },
  { group: 'Campaign', label: 'Objective: Engagement', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_ENGAGEMENT' } },
  { group: 'Campaign', label: 'Objective: Leads', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_LEADS' } },
  { group: 'Campaign', label: 'Objective: App Promotion', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_APP_PROMOTION' } },
  { group: 'Campaign', label: 'Objective: Sales', event: { type: 'CHOOSE_OBJECTIVE', value: 'OUTCOME_SALES' } },
  { group: 'Campaign', label: 'Special categories: none', event: { type: 'SET_SPECIAL_AD_CATEGORIES', value: ['NONE'] } },
  { group: 'Campaign', label: 'Special categories: Housing', event: { type: 'SET_SPECIAL_AD_CATEGORIES', value: ['HOUSING'] } },
  { group: 'Campaign', label: 'Name campaign', event: { type: 'SET_CAMPAIGN_NAME', value: 'My Campaign' } },
  { group: 'Campaign', label: 'A/B test ON (creative)', event: { type: 'TOGGLE_AB_TEST', value: true, variable: 'CREATIVE' } },
  { group: 'Campaign', label: 'Advantage+ Shopping ON (Sales only)', event: { type: 'TOGGLE_ADVANTAGE_SHOPPING', value: true } },
  { group: 'Campaign', label: 'Spending limit 1000', event: { type: 'SET_CAMPAIGN_SPENDING_LIMIT', value: 1000 } },
  { group: 'Campaign', label: 'Advantage budget ON (CBO)', event: { type: 'TOGGLE_ADVANTAGE_CAMPAIGN_BUDGET', value: true } },
  { group: 'Campaign', label: 'Advantage budget OFF', event: { type: 'TOGGLE_ADVANTAGE_CAMPAIGN_BUDGET', value: false } },
  { group: 'Campaign', label: 'Campaign budget 30 CHF/day', event: { type: 'SET_CAMPAIGN_BUDGET', budgetType: 'DAILY', amount: 30 } },
  { group: 'Campaign', label: 'Bid: Highest volume', event: { type: 'SET_CAMPAIGN_BID_STRATEGY', value: 'LOWEST_COST_WITHOUT_CAP' } },

  // ad set
  { group: 'Ad set', label: 'Name ad set', event: { type: 'SET_AD_SET_NAME', value: 'My Ad Set' } },
  { group: 'Ad set', label: 'Conv. location: Website', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'WEBSITE' } },
  { group: 'Ad set', label: 'Conv. location: App', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'APP' } },
  { group: 'Ad set', label: 'Conv. location: Instagram', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'INSTAGRAM' } },
  { group: 'Ad set', label: 'Conv. location: Messenger', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'MESSENGER' } },
  { group: 'Ad set', label: 'Conv. location: Instant forms', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'INSTANT_FORMS' } },
  { group: 'Ad set', label: 'Conv. location: Website+App', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'WEBSITE_AND_APP' } },
  { group: 'Ad set', label: 'Conv. location: Facebook Page', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'FACEBOOK_PAGE' } },
  { group: 'Ad set', label: 'Conv. location: Calls', event: { type: 'CHOOSE_CONVERSION_LOCATION', value: 'CALLS' } },
  { group: 'Ad set', label: 'Set pixel + Purchase', event: { type: 'SET_PIXEL', pixelId: '123', event: 'PURCHASE' } },
  { group: 'Ad set', label: 'Set pixel + Initiate checkout', event: { type: 'SET_PIXEL', pixelId: '123', event: 'INITIATE_CHECKOUT' } },
  { group: 'Ad set', label: 'Set catalog', event: { type: 'SET_CATALOG', catalogId: 'cat_1' } },
  { group: 'Ad set', label: 'ASC: existing-customer 20%', event: { type: 'SET_EXISTING_CUSTOMER_BUDGET', pct: 20 } },
  { group: 'Ad set', label: 'Perf goal: Conversions', event: { type: 'SET_PERFORMANCE_GOAL', value: 'OFFSITE_CONVERSIONS' } },
  { group: 'Ad set', label: 'Perf goal: Value (unlocks ROAS)', event: { type: 'SET_PERFORMANCE_GOAL', value: 'VALUE' } },
  { group: 'Ad set', label: 'Perf goal: Landing page views', event: { type: 'SET_PERFORMANCE_GOAL', value: 'LANDING_PAGE_VIEWS' } },
  { group: 'Ad set', label: 'Perf goal: Link clicks', event: { type: 'SET_PERFORMANCE_GOAL', value: 'LINK_CLICKS' } },
  { group: 'Ad set', label: 'Perf goal: IG profile visits', event: { type: 'SET_PERFORMANCE_GOAL', value: 'VISIT_INSTAGRAM_PROFILE' } },
  { group: 'Ad set', label: 'Perf goal: Page likes', event: { type: 'SET_PERFORMANCE_GOAL', value: 'PAGE_LIKES' } },
  { group: 'Ad set', label: 'Perf goal: Ad recall lift', event: { type: 'SET_PERFORMANCE_GOAL', value: 'AD_RECALL_LIFT' } },
  { group: 'Ad set', label: 'Bid: ROAS goal', event: { type: 'SET_AD_SET_BID_STRATEGY', value: 'LOWEST_COST_WITH_MIN_ROAS' } },
  { group: 'Ad set', label: 'Bid: Cost cap 10', event: { type: 'SET_AD_SET_BID_STRATEGY', value: 'COST_CAP', costPerResult: 10 } },
  { group: 'Ad set', label: 'Ad set budget 30 CHF/day', event: { type: 'SET_AD_SET_BUDGET', budgetType: 'DAILY', amount: 30 } },
  { group: 'Ad set', label: 'Ad set budget lifetime 300', event: { type: 'SET_AD_SET_BUDGET', budgetType: 'LIFETIME', amount: 300 } },
  { group: 'Ad set', label: 'Schedule', event: { type: 'SET_SCHEDULE', start: '2026-07-01', end: '2026-07-31' } },
  { group: 'Ad set', label: 'Dayparting ON', event: { type: 'TOGGLE_DAYPARTING', value: true } },
  { group: 'Ad set', label: 'Attribution 7d click 1d view', event: { type: 'SET_ATTRIBUTION', value: '7D_CLICK_1D_VIEW' } },
  { group: 'Ad set', label: 'Attribution 1d click', event: { type: 'SET_ATTRIBUTION', value: '1D_CLICK' } },
  { group: 'Ad set', label: 'Delivery: Accelerated (reservation)', event: { type: 'SET_DELIVERY_TYPE', value: 'ACCELERATED' } },
  { group: 'Ad set', label: 'Frequency cap 2 / 7d', event: { type: 'SET_FREQUENCY_CAP', impressions: 2, days: 7 } },
  { group: 'Ad set', label: 'Dynamic creative ON', event: { type: 'TOGGLE_DYNAMIC_CREATIVE', value: true } },
  { group: 'Ad set', label: 'Advantage+ audience OFF', event: { type: 'TOGGLE_ADVANTAGE_AUDIENCE', value: false } },
  { group: 'Ad set', label: 'Advantage+ audience ON', event: { type: 'TOGGLE_ADVANTAGE_AUDIENCE', value: true } },
  { group: 'Ad set', label: 'Set demographics', event: { type: 'SET_DEMOGRAPHICS', ageMin: 25, ageMax: 45, gender: 'WOMEN', locations: ['CH'], languages: ['de'] } },
  { group: 'Ad set', label: 'Detailed targeting', event: { type: 'SET_DETAILED_TARGETING', interests: ['Fashion'] } },
  { group: 'Ad set', label: 'Advantage+ placements OFF', event: { type: 'TOGGLE_ADVANTAGE_PLACEMENTS', value: false } },
  { group: 'Ad set', label: 'Advantage+ placements ON', event: { type: 'TOGGLE_ADVANTAGE_PLACEMENTS', value: true } },
  { group: 'Ad set', label: 'Manual placements', event: { type: 'SET_PLACEMENTS', publisherPlatforms: ['facebook', 'instagram'], facebook: ['feed'], instagram: ['stream', 'story', 'reels'], devices: ['mobile'] } },

  // ad
  { group: 'Ad', label: 'Name ad', event: { type: 'SET_AD_NAME', value: 'My Ad' } },
  { group: 'Ad', label: 'Set identity (Page + IG)', event: { type: 'SET_IDENTITY', pageId: '101577869202266', instagramId: '17841413048968973' } },
  { group: 'Ad', label: 'Partnership ad ON', event: { type: 'TOGGLE_PARTNERSHIP_AD', value: true } },
  { group: 'Ad', label: 'Format: Single image/video', event: { type: 'CHOOSE_FORMAT', value: 'SINGLE_IMAGE_OR_VIDEO' } },
  { group: 'Ad', label: 'Format: Carousel', event: { type: 'CHOOSE_FORMAT', value: 'CAROUSEL' } },
  { group: 'Ad', label: 'Format: Collection', event: { type: 'CHOOSE_FORMAT', value: 'COLLECTION' } },
  { group: 'Ad', label: 'Creative source: Catalog', event: { type: 'SET_CREATIVE_SOURCE', value: 'CATALOG' } },
  { group: 'Ad', label: 'Set catalog (ad)', event: { type: 'SET_CATALOG', catalogId: 'cat_1' } },
  { group: 'Ad', label: 'Set media', event: { type: 'SET_MEDIA', assetIds: ['asset_1'] } },
  { group: 'Ad', label: 'Set copy', event: { type: 'SET_COPY', primaryText: 'Shop the drop', headline: 'New in', description: 'Limited' } },
  { group: 'Ad', label: 'Destination type: Website', event: { type: 'SET_AD_DESTINATION_TYPE', value: 'WEBSITE' } },
  { group: 'Ad', label: 'CTA: Shop now', event: { type: 'SET_CTA', value: 'SHOP_NOW' } },
  { group: 'Ad', label: 'CTA: Call now', event: { type: 'SET_CTA', value: 'CALL_NOW' } },
  { group: 'Ad', label: 'CTA: Send message', event: { type: 'SET_CTA', value: 'SEND_MESSAGE' } },
  { group: 'Ad', label: 'CTA: Like page', event: { type: 'SET_CTA', value: 'LIKE_PAGE' } },
  { group: 'Ad', label: 'Destination URL', event: { type: 'SET_DESTINATION', url: 'http://instagram.com/michelletamar_', urlParameters: 'utm_source=ig' } },
  { group: 'Ad', label: 'Advantage+ creative OFF', event: { type: 'TOGGLE_ADVANTAGE_CREATIVE', value: false } },
  { group: 'Ad', label: 'Tracking: website ON', event: { type: 'SET_TRACKING', website: true } },
];

export default function App() {
  const [snapshot, send] = useMachine(adsManagerMachine, { inspect: inspector.inspect });

  const groups = useMemo(() => {
    const g: Record<string, typeof PRESETS> = {};
    for (const p of PRESETS) (g[p.group] ??= []).push(p);
    return g;
  }, []);

  const stateValue = JSON.stringify(snapshot.value, null, 2);

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={{ margin: 0, fontSize: 20 }}>Meta Ads Manager — as a State Machine</h1>
        <p style={{ margin: '4px 0 0', color: '#8a8f98', fontSize: 13 }}>
          Campaign → Ad set → Ad, one continuous machine. The Stately inspector opened in another
          tab — click below and watch it light up. Buttons that the current step can’t accept are dimmed.
        </p>
      </header>

      <div style={styles.body}>
        <aside style={styles.controls}>
          {Object.entries(groups).map(([group, presets]) => (
            <section key={group} style={{ marginBottom: 18 }}>
              <div style={styles.groupTitle}>{group}</div>
              <div style={styles.btnWrap}>
                {presets.map((p) => {
                  const can = snapshot.can(p.event);
                  return (
                    <button
                      key={p.label}
                      onClick={() => send(p.event)}
                      disabled={!can}
                      style={{ ...styles.btn, ...(can ? {} : styles.btnDisabled) }}
                      title={p.event.type}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </aside>

        <main style={styles.state}>
          <div style={styles.groupTitle}>Current state</div>
          <pre style={styles.pre}>{stateValue}</pre>
          <div style={styles.groupTitle}>Context</div>
          <pre style={styles.pre}>{JSON.stringify(snapshot.context, null, 2)}</pre>
        </main>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif', color: '#e6e6e6', background: '#0e0f12', minHeight: '100vh' },
  header: { padding: '16px 20px', borderBottom: '1px solid #23262d', background: '#141519' },
  body: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, alignItems: 'start' },
  controls: { padding: 16, borderRight: '1px solid #23262d', maxHeight: 'calc(100vh - 90px)', overflow: 'auto' },
  state: { padding: 16, position: 'sticky', top: 0 },
  groupTitle: { textTransform: 'uppercase', letterSpacing: '.06em', fontSize: 11, color: '#7aa2f7', margin: '10px 0 6px' },
  btnWrap: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  btn: { background: '#1b1e26', color: '#e6e6e6', border: '1px solid #2b2f3a', borderRadius: 6, padding: '5px 9px', fontSize: 12, cursor: 'pointer' },
  btnDisabled: { opacity: 0.3, cursor: 'not-allowed' },
  pre: { background: '#141519', border: '1px solid #23262d', borderRadius: 8, padding: 12, fontSize: 12, lineHeight: 1.5, overflow: 'auto', whiteSpace: 'pre-wrap' },
};
