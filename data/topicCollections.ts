// Curated topic collections — only surah numbers + Bangla descriptions.
// Surah names/ayah counts are fetched live from the Quran.com API
// (see lib/quran.ts fetchChapters), never typed here. No Quran text.
export interface TopicCollection {
  id: string;
  icon: string;
  titleBn: string;
  descBn: string;
  surahs: number[];
}

export const TOPIC_COLLECTIONS: TopicCollection[] = [
  {
    id: "namaz-dua",
    icon: "🤲",
    titleBn: "নামাজ ও দোয়া",
    descBn: "নামাজে পড়া ও দোয়ার জন্য পরিচিত সূরাগুলো — ফাতিহা থেকে শুরু করে শেষ তিন সূরা পর্যন্ত।",
    surahs: [1, 14, 17, 25, 40, 112, 113, 114],
  },
  {
    id: "dhoirjo",
    icon: "🌿",
    titleBn: "ধৈর্য ও সান্ত্বনা",
    descBn: "কঠিন সময়ে মন শান্ত রাখতে ও ধৈর্য ধরতে সাহায্য করে এমন সূরাগুলো।",
    surahs: [2, 3, 12, 13, 39, 65, 94, 103],
  },
  {
    id: "nabider-kahini",
    icon: "📖",
    titleBn: "নবীদের কাহিনি",
    descBn: "আগের নবী-রাসূলদের জীবনের ঘটনা ও শিক্ষা যেসব সূরায় বেশি এসেছে।",
    surahs: [10, 11, 12, 14, 19, 20, 21, 26, 28, 37, 71],
  },
  {
    id: "akhirat",
    icon: "🌙",
    titleBn: "আখিরাত ও জান্নাত-জাহান্নাম",
    descBn: "কিয়ামত, হিসাব, জান্নাত ও জাহান্নামের বর্ণনা যেসব সূরায় প্রধান বিষয়।",
    surahs: [56, 67, 69, 75, 78, 81, 82, 84, 99, 101],
  },
  {
    id: "poribar-somaj",
    icon: "🏠",
    titleBn: "পরিবার ও সমাজ",
    descBn: "পরিবার, আচরণ ও সমাজজীবনের নির্দেশনা যেসব সূরায় বেশি এসেছে।",
    surahs: [4, 24, 31, 33, 49, 60, 65],
  },
  {
    id: "srishti-prokriti",
    icon: "🌍",
    titleBn: "সৃষ্টি ও প্রকৃতি",
    descBn: "আল্লাহর সৃষ্টি ও প্রকৃতির নিদর্শন নিয়ে ভাবনার সূরাগুলো।",
    surahs: [6, 13, 16, 30, 35, 55, 67],
  },
  {
    id: "iman-tawhid",
    icon: "☪️",
    titleBn: "ঈমান ও তাওহীদ",
    descBn: "আল্লাহর একত্ব ও ঈমানের মূল শিক্ষা যেসব সূরায় স্পষ্টভাবে এসেছে।",
    surahs: [2, 6, 10, 39, 59, 112],
  },
  {
    id: "choto-surah",
    icon: "⭐",
    titleBn: "ছোট সূরা (মুখস্থের জন্য)",
    descBn: "নতুনদের মুখস্থ শুরু করার জন্য ছোট ও সহজ সূরাগুলো।",
    surahs: [94, 97, 103, 105, 106, 108, 110, 112, 113, 114],
  },
];
