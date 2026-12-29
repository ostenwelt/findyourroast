// Contains data from Overture Maps Foundation (CDLA Permissive 2.0, Apache 2.0). See findyourroast.com/data-sources/
// REAL SHOPS from each shop's own website and menu, checked Dec 14, 2026 (data/research/*.json).
// Ratings are not shown until Google is connected.
window.FYR = {
  drinks: [
    {id: "pour-over", label: "Pour-over", words: ["pour-over","pour over","pourover","v60","chemex","filter","hand pour"]},
    {id: "espresso", label: "Espresso", words: ["espresso","shot"]},
    {id: "cortado", label: "Cortado", words: ["cortado","gibraltar"]},
    {id: "cappuccino", label: "Cappuccino", words: ["cappuccino","capp"]},
    {id: "latte", label: "Latte", words: ["latte"]},
    {id: "flat-white", label: "Flat white", words: ["flat white","flat-white","flatwhite"]},
    {id: "cold-brew", label: "Cold brew", words: ["cold brew","cold-brew","iced coffee"]},
    {id: "drip", label: "Drip", words: ["drip","batch","house coffee"]},
    {id: "decaf", label: "Decaf", words: ["decaf"]},
    {id: "any", label: "Any coffee", words: ["any coffee","coffee shop","specialty","cafe","café"]}
  ],
  cities: ["Atlanta", "Acworth", "Alpharetta", "Canton", "Chamblee", "Clarkston", "College Park", "Cumming", "Decatur", "Duluth", "Dunwoody", "Johns Creek", "Kennesaw", "Lawrenceville", "Marietta", "Norcross", "Roswell", "Smyrna", "Suwanee", "Tucker"],
  roasts: {1:{label:"Light",color:"#D2B86A"},2:{label:"Medium light",color:"#C98A55"},3:{label:"Medium",color:"#A2523A"},4:{label:"Medium dark",color:"#5E2E33"},5:{label:"Dark",color:"#2A2522"}},
  photoFor: {"pour-over":["v60","pourover-bar","cafe-counter"],"espresso":["espresso-pour","espresso-machine","portafilters"],"cortado":["espresso-machine","barista-smile"],"cappuccino":["barista-smile","espresso-machine"],"latte":["barista-smile","mug-sunlight"],"flat-white":["barista-smile","mug-sunlight"],"cold-brew":["mug-sunlight","cafe-bright"],"drip":["pour-mug","mug-sunlight"],"decaf":["mug-sunlight","pour-mug"],"_":["cafe-bright","cafe-counter"]},
  hasRatings: false,
  hasRatings: false,
  hasRatings: false,
  hasRatings: false,
  hasRatings: false,
  hasRatings: true,
  api: "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-places",
  hasRatings: true,
  api: "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-places",
  hasRatings: true,
  api: "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-places",
  shops: [
 {
  "id": "u1",
  "metro": "us",
  "name": "Myth & Legend Coffee Clarkesville",
  "neighborhood": null,
  "city": "Clarkesville",
  "addr": "1084 Hollywood Hwy, Clarkesville, GA 30523",
  "website": "https://www.mythandlegend.coffee/pages/clarkesville",
  "menu_url": "https://www.mythandlegend.coffee/pages/clarkesville",
  "drinks": [
   "pour-over",
   "espresso",
   "latte",
   "cold-brew"
  ],
  "visited": {},
  "brew_methods": [],
  "roast": null,
  "roaster": "Because Coffee",
  "checkedLabel": "Dec 29, 2026",
  "lat": 34.6235,
  "lng": -83.4977,
  "place": null,
  "rating": null,
  "reviews": null,
  "roastsOwn": false
 },
 {
  "id": "u2",
  "metro": "us",
  "name": "Myth & Legend Coffee St. Augustine",
  "neighborhood": null,
  "city": "St. Augustine",
  "addr": "88 Charlotte St, St. Augustine, FL 32084",
  "website": "https://www.mythandlegend.coffee/pages/st-augustine-fl",
  "menu_url": "https://www.mythandlegend.coffee/pages/st-augustine-fl",
  "drinks": [
   "espresso"
  ],
  "visited": {},
  "brew_methods": [],
  "roast": null,
  "roaster": null,
  "checkedLabel": "Dec 29, 2026",
  "lat": 29.89408,
  "lng": -81.31173,
  "place": null,
  "rating": null,
  "reviews": null,
  "roastsOwn": false
 }
]
};
