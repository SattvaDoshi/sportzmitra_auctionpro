const u = (id, w = 900) =>
    `https://images.unsplash.com/${id}?q=80&w=${w}&auto=format&fit=crop`;

export const IMG = {
    heroStadium: u("photo-1759733858225-f6d984629ea9", 1400),
    batsman: u("photo-1785906359458-a03460ad7073"),
    stumps: u("photo-1759733841123-b8e1d75ee45c"),
    action: u("photo-1779488389208-fd2dd9550919"),
    phone: "/features-phone.png"
};

export const NAV_LINKS = [
    { label: "Auctions", href: "#auctions" },
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "Contact", href: "#contact" },
];

export const AUCTIONS = {
    ongoing: [
        {
            id: "mumbai-champions-trophy",
            featured: true,
            image: IMG.heroStadium,
            tournament: "Mumbai Champions Trophy",
            venue: "Dadoji Stadium · Thane",
            date: "SAT 14 JUN",
            time: "7:45 PM IST",
            teams: 6,
            players: 90,
            purse: "10,000 pts pool",
            status: "LIVE",
            progress: "24 of 90 players sold",
            cta: "Watch Live Bid",
        },
        {
            id: "bangalore-corporate-cup",
            tournament: "Bangalore Corporate Cup",
            venue: "XLR Grounds · Whitefield",
            date: "SAT 14 JUN",
            time: "8:30 PM IST",
            teams: 4,
            players: 56,
            purse: "6,000 pts pool",
            status: "LIVE",
            progress: "11 of 56 players sold",
            cta: "Watch Live Bid",
        },
        {
            id: "delhi-night-league",
            tournament: "Delhi Night League",
            venue: "Garden Estate · Najafgarh",
            date: "SUN 15 JUN",
            time: "9:00 PM IST",
            teams: 8,
            players: 112,
            purse: "14,000 pts pool",
            status: "LIVE",
            progress: "Marquee round · 6 of 112 sold",
            cta: "Watch Live Bid",
        },
    ],
    upcoming: [
        {
            id: "hyderabad-premier-league",
            featured: true,
            image: IMG.stumps,
            tournament: "Hyderabad Premier League",
            venue: "Secunderabad Turf · Gymkhana",
            date: "SUN 22 JUN",
            time: "6:30 PM IST",
            teams: 6,
            players: 90,
            purse: "10,000 pts pool",
            status: "UPCOMING",
            progress: "48 scouts registered",
            cta: "Set Reminder",
        },
        {
            id: "chennai-super-cup",
            tournament: "Chennai Super Cup",
            venue: "Marina Turf · OMR",
            date: "FRI 27 JUN",
            time: "7:15 PM IST",
            teams: 5,
            players: 70,
            purse: "8,000 pts pool",
            status: "UPCOMING",
            progress: "31 scouts registered",
            cta: "Set Reminder",
        },
        {
            id: "pune-weekend-warriors",
            tournament: "Pune Weekend Warriors",
            venue: "Balewadi Nets · Pune",
            date: "SAT 28 JUN",
            time: "5:00 PM IST",
            teams: 4,
            players: 56,
            purse: "6,000 pts pool",
            status: "UPCOMING",
            progress: "19 scouts registered",
            cta: "Set Reminder",
        },
    ],
};

export const PLANS = [
    {
        id: "starter",
        name: "Starter Club",
        points: "500 pts",
        per: "per tournament",
        subtitle: "Ideal for a single weekend local tournament",
        features: [
            "1 tournament",
            "Up to 6 teams",
            "Up to 90 players",
            "Standard live broadcast",
            "PDF squad export",
        ],
        popular: false,
    },
    {
        id: "pro",
        name: "Pro Premier",
        points: "1,500 pts",
        per: "per tournament",
        subtitle: "Most loved by district leagues & corporate cups",
        features: [
            "3 tournaments",
            "Up to 12 teams",
            "Up to 250 players",
            "HD projector stream",
            "Custom bidding rules",
            "Priority support",
        ],
        popular: true,
    },
    {
        id: "elite",
        name: "Franchise Elite",
        points: "3,500 pts",
        per: "per tournament",
        subtitle: "For federations, leagues & multi-season cups",
        features: [
            "Unlimited tournaments",
            "Unlimited teams & players",
            "Dedicated auctioneer console",
            "Custom logo branding",
            "API & YouTube overlay",
            "24/7 live assistance",
        ],
        popular: false,
    },
];

export const HERO_STATS = [
    { value: "500+", label: "Auctions hosted" },
    { value: "12K+", label: "Players scouted" },
    { value: "8.4M", label: "Points bid last season" },
];

