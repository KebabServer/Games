export const HELP = {
 "smartFlipping":["Smart Flipping","Ranks independent buy-and-resell plans by estimated net batch profit, after GE tax. Both trade prices must be fresh. Quantity is capped by budget, unused GE buy limit and a chosen fraction of the smaller hourly trade side when enabled. Optional conservative pricing narrows the spread using hourly averages. Actual fills and timing are unknown."],
 "smartFlipQty":["Flip quantity","Maximum suggested quantity for one cycle under the budget, listed four-hour buy limit and selected share of the smaller hourly trade side, if enabled. Assumes the full buy limit is available."],
 "smartFlipCapital":["Flip capital","Quantity multiplied by suggested buy price. Capital remains tied up until the items sell."],
 "smartFlipVolume":["Two-side volume","Smaller of instant-buy and instant-sell counts in the latest completed hourly aggregate. This is a conservative planning ceiling, not a prediction of available orders."],
 "smartFlipProfit":["Flip plan profit","Quantity times sell price minus buy price and estimated tax per item. Independent single-cycle plan; not a GP/hour estimate."],
 "smartAlchemy":["Smart High Alchemy","Ranks independent one-hour purchase plans by net profit after runes, capped by starting budget, listed GE limit, cast rate and a selected share of observed hourly volume. Instant and patient offers use different price and volume sides. No prediction of actual fills."],
 "smartPlanProfit":["Plan profit","Estimated profit per item multiplied by the suggested quantity. Each row uses your full available budget independently; do not buy every row at once."],
 "smartQty":["Suggested quantity","Minimum of affordable items including runes, cast rate, listed four-hour limit and selected share of relevant hourly volume (if enabled). Assumes your GE limit is unused. Historical volume does not guarantee fills."],
 "smartCapital":["Required capital","Suggested quantity times item offer price plus rune costs. No recycling of alchemy proceeds assumed."],
 "smartVolume":["Relevant hourly volume","Latest completed hourly trade count on the selected price side: high for instant buys and low for patient buys. A planning cap, not available supply."],
  "maxAlcBuy":["Maximum alchemy buyout (break-even)","The most GP you can pay for one item without making a loss from the selected alchemy spell: fixed alchemy value minus the current rune cost, rounded down to whole GP. Includes fire runes if no staff of fire is selected. Buying below this amount makes a profit; buying above it makes a loss. No GE sale tax applies to alchemy. A zero or negative amount means no positive purchase price can break even."],
 "priceCheck":["Price Check","All items in the GE item mapping are searchable, even if they make a loss, have no recent trades or lack a price. The membership filter still applies. Older observations remain visible, with separate price ages."],
 "buyAge":["Buy price age","Time elapsed since the last observed instant-buy trade. A dash means no valid timestamp is available."],
 "sellAge":["Sell price age","Time elapsed since the last observed instant-sell trade. A dash means no valid timestamp is available."],
  "lowAlchemy":["Low Alchemy","Requires 21 Magic, one nature rune and three fire runes per cast (or an equipped staff of fire). Gives 31 Magic XP and the item's fixed low-alchemy value. No GE sale fee applies."],
  "lowInsta":["Low alc profit (insta)","Fixed low-alchemy value minus the observed instant-buy price and Low Alchemy rune costs."],
  "lowSlow":["Low alc profit (Slow buy)","Fixed low-alchemy value minus the observed instant-sell price and Low Alchemy rune costs. A patient buy offer may not fill."],
  "lowValue":["Low alch value","Fixed GP returned by Low Level Alchemy, taken from the OSRS Wiki item mapping."],
  "lowCost":["Low cost including runes","Observed instant-buy price plus one nature rune and three fire runes, or one nature rune if a staff of fire is selected."],
  "lowHourly":["Low Alchemy cast-rate GP/h","Estimated Low Alchemy profit per cast times selected casts per hour. This theoretical rate does not account for GE limits, item supply or downtime."],
  "alcInsta": ["Alc profit (insta)", "Fixed high alchemy value minus the latest instant-buy price and the spell's rune cost. This is the estimated net GP per cast when buying immediately."],
  "alcSlow": ["Alc profit (Slow buy)", "Fixed high alchemy value minus the latest instant-sell price and the spell's rune cost. This estimates the profit from a patient buy offer near the instant-sell price; a fill is not guaranteed. Missing or stale prices display a dash."],
  "ge": [
    "How the Grand Exchange works",
    "The GE matches player buy and sell offers. Enter an item, quantity and price; a matching offer can fill immediately or in parts, otherwise it waits. If a cheaper sell offer already exists, you receive the difference back. Collect your items or coins from the GE. Most sales incur a 2% seller fee, rounded down, capped at 5 million GP per item. Purchases have no GE tax. Most items also have a four-hour buying limit. The scanner shows completed trades, not the live order book."
  ],
  "trading": [
    "How to use the trading engine",
    "High Alchemy: buy an item, cast the spell and receive its fixed alchemy value. Flipping: place a lower buy offer, wait for a fill, then place a higher sell offer. The engine deducts rune costs or selling tax respectively. Start with a small test trade: quoted prices do not guarantee fills."
  ],
  "alchemy": [
    "High Alchemy",
    "Requires 55 Magic, one nature rune and five fire runes per cast (or an equipped staff of fire). Profit = fixed high-alch value − item purchase price − rune costs. No GE tax is charged on the coins generated by the spell."
  ],
  "flip": [
    "Flipping",
    "Aim to buy at the observed low price and sell at the observed high price. For example, buy for 9,500 GP and sell for 10,000 GP; the 200 GP selling fee leaves 300 GP profit. Offers can take time or fail to fill; prices may move against you."
  ],
  "tax": [
    "Grand Exchange tax",
    "The seller normally pays 2% of the actual sale price per item, rounded down to whole GP, with a 5,000,000 GP maximum per item. Items selling below 50 GP have zero fee after rounding; certain items are exempt. Buyers pay no GE fee. The scanner uses a conservative exemption list."
  ],
  "buy": [
    "Instant-buy price",
    "Latest observed price paid by a buyer who matched an existing sell offer. Often higher than the instant-sell price. It is not a guaranteed current ask."
  ],
  "sell": [
    "Instant-sell price",
    "Latest observed price received before tax when a seller matched a buy offer. It is not a guaranteed current bid."
  ],
  "spread": [
    "Raw price spread",
    "Observed instant-buy price minus observed instant-sell price. This is the gross potential flipping margin before selling tax, not guaranteed profit."
  ],
  "limit": [
    "Four-hour buy limit",
    "The maximum quantity of an item you can buy through the GE during a four-hour period, starting with your first purchase in that period. Selling items does not restore the limit. Some related items share a limit."
  ],
  "roi": [
    "Return on investment (ROI)",
    "Net profit divided by the total purchase cost, multiplied by 100. For alchemy, cost includes runes. For example, 300 GP profit from a 10,000 GP investment gives 3% ROI."
  ],
  "volume": [
    "Trading volume and liquidity",
    "Volume counts items traded, not the number of players. The table shows both sides combined in the latest completed hourly aggregate. The filter uses instant-buy volume for alchemy and the smaller side for flipping. Higher volume can help fills, but does not guarantee them."
  ],
  "age": [
    "Price freshness",
    "Time since the relevant observed trade. Flipping uses the older buy/sell observation; alchemy uses the instant-buy observation. Stale prices can make apparent profit unreliable. The filter excludes prices older than your selected limit."
  ],
  "marketAge": [
    "Market trade age",
    "Time since the older available instant-buy or instant-sell observation. If only one timestamp exists, that observation is used. This is not the time since the website last refreshed."
  ],
  "alchValue": [
    "High alch value",
    "Fixed GP generated by High Level Alchemy before rune and item costs. It is not the GE market price."
  ],
  "profit": [
    "Net profit per item",
    "Alchemy: alch value minus purchase and rune costs. Flipping: target sale price minus target purchase price and GE selling fee. Estimates use observed prices."
  ],
  "batch": [
    "Profit per buy limit",
    "Estimated net profit per item multiplied by the item's four-hour purchase limit. Assumes every purchase and sale or cast completes at the estimated prices."
  ],
  "hourly": [
    "Cast-rate GP per hour",
    "Net alchemy profit per item multiplied by your selected casts per hour. This theoretical rate does not account for GE limits, supply, downtime or cash required."
  ],
  "cost": [
    "Cost including runes",
    "Observed instant-buy price plus one nature rune and, if no fire staff is selected, five fire runes."
  ],
  "targetBuy": [
    "Target buy offer",
    "The observed instant-sell price, used as an estimate for a patient buy offer. You may have to wait or adjust your price."
  ],
  "targetSell": [
    "Target sell offer",
    "The observed instant-buy price, used as an estimate for a patient sell offer. Tax is deducted from the actual sale price."
  ],
  "nature": [
    "Nature rune cost",
    "The latest observed instant-buy price of a nature rune, used in every alchemy calculation. Stale or missing rune prices prevent alchemy recommendations."
  ],
  "membership": [
    "Membership filter",
    "F2P shows items that can be used or traded in free-to-play. All items also includes members-only items. Membership does not guarantee you meet individual item or skill requirements."
  ],
  "bond": [
    "Bond price",
    "Observed instant-buy price of an Old School bond. A bond normally gives 14 days of membership when redeemed individually. The displayed price may change."
  ],
  "casts": [
    "Casting speed",
    "Set your expected casts per hour. High Alchemy is capped at 1,200 and Low Alchemy at 2,000 (three game ticks per cast); actual speed and supply may be lower."
  ]
};
const tip=document.createElement('div');tip.id='ge-help-tooltip';tip.className='help-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;
const title=document.createElement('strong'),body=document.createElement('span');tip.append(title,body);document.body.append(tip);
let active=null,pinned=false,timer;
function hide(){clearTimeout(timer);if(active)active.removeAttribute('aria-describedby');active=null;pinned=false;tip.hidden=true;tip.style.display='none';}
function position(){if(!active)return;if(!active.isConnected){hide();return;}const r=active.getBoundingClientRect();const w=tip.offsetWidth,h=tip.offsetHeight;if(r.bottom<0||r.top>window.innerHeight||r.right<0||r.left>window.innerWidth){hide();return;}tip.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+(r.width-w)/2))+'px';tip.style.top=Math.max(8,Math.min(window.innerHeight-h-8,r.bottom+8+h<=window.innerHeight?r.bottom+8:r.top-h-8))+'px';}
function show(b,lock=false){clearTimeout(timer);if(active!==b){hide();active=b;}pinned=pinned||lock;const [heading,description]=HELP[b.dataset.helpKey];title.textContent=heading;body.textContent=description;b.setAttribute('aria-describedby',tip.id);tip.hidden=false;tip.style.display='block';position();}
function schedule(){clearTimeout(timer);if(!pinned)timer=setTimeout(()=>{if(!pinned)hide();},220);}
export function addHelp(host,key){if(!HELP[key])return;let b=host.querySelector(':scope > .help-icon');if(!b){b=document.createElement('button');b.type='button';b.className='help-icon';b.textContent='?';host.append(b);}if(b.dataset.helpReady)return;b.dataset.helpReady='true';b.dataset.helpKey=key;b.setAttribute('aria-label','Help: '+HELP[key][0]);b.title=HELP[key].join('\n\n');b.addEventListener('mouseenter',()=>show(b));b.addEventListener('mouseleave',()=>{if(active===b)schedule();});b.addEventListener('focus',()=>show(b));b.addEventListener('blur',()=>{if(active===b)hide();});b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(active===b&&pinned)hide();else show(b,true);});}
document.querySelectorAll('[data-help]').forEach(el=>addHelp(el,el.dataset.help));tip.addEventListener('mouseenter',()=>clearTimeout(timer));tip.addEventListener('mouseleave',schedule);document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target)&&!tip.contains(e.target))hide();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){hide();e.stopPropagation();}});window.addEventListener('resize',position);document.addEventListener('scroll',position,true);
