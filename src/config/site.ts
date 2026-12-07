export const site = {
  name: "All Fitness Health Club",
  shortName: "All Fitness",
  whatsapp: "919355771777",
  phoneDisplay: "+91 93557 71777",
  email: "hello@allfitnessclub.in",
  address: ["Shaktifarm", "Udham Singh Nagar, Uttarakhand", "PIN 263151"],
  mapsQuery: "Shaktifarm Uttarakhand 263151",
  hours: [
    { days: "Mon – Sat", time: "5:30 AM – 10:30 PM" },
    { days: "Sunday", time: "7:00 AM – 12:00 PM" },
  ],
  instagram: "https://instagram.com/",
};

export const durations = [
  { months: 1, label: "1 Month" },
  { months: 3, label: "3 Months" },
  { months: 6, label: "6 Months" },
] as const;

export type Plan = {
  id: string;
  name: string;
  tag: string;
  monthly: number;
  featured?: boolean;
  features: string[];
};

export const plans: Plan[] = [
  {
    id: "strength",
    name: "Strength",
    tag: "Gym Equipment",
    monthly: 500,
    features: [
      "Full free-weights floor",
      "Machines & racks",
      "Locker & changing room",
      "Diet plan on request",
    ],
  },
  {
    id: "complete",
    name: "Complete",
    tag: "Gym + Cardio",
    monthly: 800,
    featured: true,
    features: [
      "Everything in Strength",
      "Treadmills & electric equipment",
      "Cardio zone access",
      "Diet plan on request",
    ],
  },
];

export const formatINR = (n: number) => "₹" + n.toLocaleString("en-IN");

export const waLink = (text: string) =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
