// app/(tabs)/home.tsx
// Bownd Home — premium dashboard, 1-for-1 rework of the owner-designated
// mockup (Space bownd-premium-dashboard) per Mark's rework directive
// 2026-12-14 15:52 CST (Forge job cdcfb7a4; first proof ec1707e rejected).
// Home screen ONLY. Fonts (Cormorant Garamond + Manrope) and the mockup's
// owned photos are loaded inside this file only — _layout, tabs, and every
// other screen are untouched.
// Data: events come from fetchEvents() (the existing published feed) —
// never the mockup's sample listings. The hero is the mockup's designated
// featured card (NYE at Union Station), as directed. Category counts and
// Next lines are computed per category from the feed; a category with no
// feed events is omitted from the grid (no zero tiles, no shared fallback).
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ImageBackground,
  SafeAreaView,
  Pressable,
  StatusBar,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useFonts } from "expo-font";

import { EVENTS, EventItem } from "../../data/events";
import { VENUES } from "../../data/venues";
import { fetchEvents } from "../../lib/store";

// ---- Locked premium identity (mockup theme.css, verbatim tokens) ----
const C = {
  bg: "#0F0A1F",
  bgDeep: "#0A0616",
  surface: "#181029",
  surfaceRaised: "#1E1538",
  text: "#F5F0E6",
  dim: "#A79FC4",
  dimStrong: "#7E76A3",
  border: "rgba(231,207,154,0.16)",
  borderSoft: "rgba(231,207,154,0.09)",
  gold: "#D8B56B",
  goldBright: "#E7CF9A",
  onAccent: "#2A1E05",
};
const GRAD: [string, string, string] = ["#3D7BFF", "#7A3DFF", "#A93DFF"];

// Font families — loaded by useFonts() in this file only.
const SERIF = "CormorantGaramond-600";
const SERIF_MED = "CormorantGaramond-500";
const SANS = "Manrope-400";
const SANS_SB = "Manrope-600";
const SANS_B = "Manrope-700";
const SANS_XB = "Manrope-800";

// ---- Mockup's owned photos, brought into the repo for Home ----
const IMG = {
  union: require("../../assets/home/union-station-night.jpg"),
  karaoke: require("../../assets/home/karaoke.jpg"),
  comedy: require("../../assets/home/comedy-club.jpg"),
  rooftop: require("../../assets/home/rooftop-party.jpg"),
  run: require("../../assets/home/run-club.jpg"),
};

// ---- Designated hero (mockup FEATURED, verbatim) ----
const HERO = {
  title: "New Year's Eve at Union Station",
  venue: "Union Station",
  neighborhood: "Downtown",
  dayLabel: "Thu, Dec 31",
  time: "8:00 PM – 1:00 AM",
  price: "From $75",
  note: "The big room, the big countdown — Kansas City's marquee night of the year.",
};

// ---- Category set (filed, verbatim) ----
type CatDef = {
  key: string;
  name: string;
  cadence: string;
  icon: string;
  photo?: any;
  seasonalNote?: string;
};
const CATEGORIES: CatDef[] = [
  { key: "trivia", name: "Trivia", cadence: "Every weeknight", icon: "bulb-outline" },
  { key: "karaoke", name: "Karaoke", cadence: "Nightly", icon: "mic-outline", photo: IMG.karaoke },
  { key: "comedy", name: "Comedy", cadence: "Nightly", icon: "happy-outline", photo: IMG.comedy },
  { key: "run", name: "Run Clubs", cadence: "Mornings & evenings", icon: "footsteps-outline", photo: IMG.run },
  { key: "dance", name: "Dance", cadence: "Nightly", icon: "musical-notes-outline", photo: IMG.rooftop },
  { key: "bingo", name: "Music Bingo", cadence: "Every weeknight", icon: "disc-outline" },
  { key: "music", name: "Live Music", cadence: "Nightly", icon: "musical-note-outline" },
  { key: "watch", name: "Watch Parties", cadence: "Game days", icon: "tv-outline" },
  { key: "food", name: "Food & Drink", cadence: "Daily", icon: "restaurant-outline" },
  { key: "seasonal", name: "Holiday Pop-Ups", cadence: "Seasonal slot · Nov – Jan", icon: "sparkles-outline", seasonalNote: "Next: Spring Markets & Gardens in February" },
];

// Ordered matchers — most specific first, so an event lands in exactly one
// category (Music Bingo before Live Music, Jazz before Cocktails, etc.).
const MATCHERS: { key: string; keywords: string[] }[] = [
  { key: "bingo", keywords: ["bingo"] },
  { key: "karaoke", keywords: ["karaoke"] },
  { key: "comedy", keywords: ["comedy", "improv", "stand-up", "standup", "mic madness", "laugh"] },
  { key: "trivia", keywords: ["trivia", "quiz"] },
  { key: "run", keywords: ["run", "5k", "jog", "marathon"] },
  { key: "watch", keywords: ["watch party", "watch", "football", "chiefs", "super bowl"] },
  { key: "dance", keywords: ["dance", "silent disco", "disco", "salsa", "bachata", "two-step", "dj"] },
  { key: "seasonal", keywords: ["holiday", "christmas", "krampus", "winter market", "pop-up", "popup", "new year"] },
  { key: "food", keywords: ["food", "taco", "wine", "tasting", "brunch", "cocktail", "dinner", "dessert", "crawl", "treats", "stroll", "happy hour", "tequila", "market"] },
  { key: "music", keywords: ["jazz", "live music", "concert", "band", "trio", "revue", "jam night", "soul", "music"] },
];

function catOf(e: EventItem): CatDef | null {
  const hay = (e.title + " " + (e.vibeTags || []).join(" ")).toLowerCase();
  for (const m of MATCHERS) {
    if (m.keywords.some((k) => hay.includes(k))) {
      return CATEGORIES.find((c) => c.key === m.key) ?? null;
    }
  }
  return null;
}
function matchesCat(e: EventItem, key: string | null) {
  if (!key) return true;
  return catOf(e)?.key === key;
}

function venueName(e: EventItem) {
  const v = (VENUES as any[]).find((x: any) => x.id === (e as any).venueId || x.name === (e as any).venueId);
  return v?.name ?? (e as any).venueId ?? "Venue";
}
function startOf(e: EventItem) {
  return new Date(e.startISO);
}
function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function fmtTime(d: Date) {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
function fmtDay(d: Date) {
  const now = new Date();
  const tom = new Date(now); tom.setDate(now.getDate() + 1);
  if (sameDay(d, now)) return "Tonight";
  if (sameDay(d, tom)) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
function fmtDayLabel(d: Date) {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
function spotlightImage(e: EventItem) {
  const c = catOf(e);
  if (c?.photo) return c.photo;
  return IMG.union;
}

type TierKey = "free" | "plus" | "vip";
const TIERS: Record<TierKey, { label: string; price: string; blurb: string }> = {
  free: { label: "Free", price: "$0", blurb: "The full feed — every event, every category, identical for everyone." },
  plus: { label: "Plus", price: "$7.99/mo", blurb: "Everything in Free, plus one free perk at each partner, every quarter." },
  vip: { label: "VIP", price: "$19.99/mo", blurb: "Everything in Plus — the partner perk program, every quarter." },
};

export default function Home() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Fonts load inside this screen file only (Home-only directive).
  const [fontsLoaded] = useFonts({
    "CormorantGaramond-500": require("../../assets/fonts/home/CormorantGaramond-500.ttf"),
    "CormorantGaramond-600": require("../../assets/fonts/home/CormorantGaramond-600.ttf"),
    "CormorantGaramond-700": require("../../assets/fonts/home/CormorantGaramond-700.ttf"),
    "Manrope-400": require("../../assets/fonts/home/Manrope-400.ttf"),
    "Manrope-600": require("../../assets/fonts/home/Manrope-600.ttf"),
    "Manrope-700": require("../../assets/fonts/home/Manrope-700.ttf"),
    "Manrope-800": require("../../assets/fonts/home/Manrope-800.ttf"),
  });
  const [events, setEvents] = useState<EventItem[]>(EVENTS);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [heroSaved, setHeroSaved] = useState(false);
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [spotIdx, setSpotIdx] = useState(0);
  const [showTomorrow, setShowTomorrow] = useState(false);
  const [tier, setTier] = useState<TierKey>("plus");
  const [perkClaimed, setPerkClaimed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchEvents().then((rows) => {
      if (alive && rows && rows.length) setEvents(rows);
    });
    return () => { alive = false; };
  }, []);

  const sorted = useMemo(
    () => [...events].sort((a, b) => startOf(a).getTime() - startOf(b).getTime()),
    [events]
  );
  const now = new Date();
  const tomorrowDate = new Date(now); tomorrowDate.setDate(now.getDate() + 1);
  const weekStart = new Date(now); weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 7);

  // Tonight / tomorrow — feed events on those days only. No fallback to
  // other days' events (rework directive: no shared fallback event).
  const tonight = useMemo(
    () => sorted.filter((e) => sameDay(startOf(e), now) && matchesCat(e, catFilter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted, catFilter]
  );
  const tomorrow = useMemo(
    () => sorted.filter((e) => sameDay(startOf(e), tomorrowDate) && matchesCat(e, catFilter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted, catFilter]
  );

  // Spotlight — feed events flagged spotlight only, no fallback slice.
  const spotlights = useMemo(
    () => sorted.filter((e) => e.category === "spotlight" && matchesCat(e, catFilter)),
    [sorted, catFilter]
  );
  const spot = spotlights.length
    ? spotlights[Math.min(spotIdx, spotlights.length - 1)]
    : undefined;

  // Featured — feed events flagged featured only, no fallback to all events.
  const featuredList = useMemo(
    () => sorted.filter((e) => e.category === "featured" && matchesCat(e, catFilter)).slice(0, 5),
    [sorted, catFilter]
  );

  // This weekend — the Fri–Sun weekend that contains today when today is
  // Sat/Sun, otherwise the coming Fri–Sun. Day labels are each date's real
  // weekday (fmtDayLabel), never a reused label.
  const weekend = useMemo(() => {
    const dow = now.getDay(); // 0 Sun … 6 Sat
    const toFri = dow === 6 ? -1 : dow === 0 ? -2 : (5 - dow + 7) % 7;
    const fri = new Date(now); fri.setDate(now.getDate() + toFri); fri.setHours(0, 0, 0, 0);
    const sun = new Date(fri); sun.setDate(fri.getDate() + 2); sun.setHours(23, 59, 59, 999);
    const inWin = sorted.filter((e) => {
      const t = startOf(e);
      return t >= fri && t <= sun && matchesCat(e, catFilter);
    });
    const groups = new Map<string, { label: string; items: EventItem[] }>();
    for (const e of inWin) {
      const sd = startOf(e);
      const k = sd.toDateString();
      if (!groups.has(k)) groups.set(k, { label: fmtDayLabel(sd), items: [] });
      groups.get(k)!.items.push(e);
    }
    return {
      groups: [...groups.values()],
      count: inWin.length,
      range: `${fmtDayLabel(fri)} – ${fmtDayLabel(sun)}`,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted, catFilter]);

  // Per-category stats, computed per category from the feed (rework
  // directive): tonight count, this-week count, and that category's own
  // next event — tonight's first, else its earliest upcoming one.
  const catStats = useMemo(() => {
    const stats = new Map<string, { tonightCount: number; weekCount: number; next?: EventItem }>();
    for (const c of CATEGORIES) {
      const matched = sorted.filter((e) => catOf(e)?.key === c.key);
      const tonightCount = matched.filter((e) => sameDay(startOf(e), now)).length;
      const week = matched.filter((e) => {
        const t = startOf(e);
        return t >= weekStart && t < weekEnd;
      });
      const next =
        matched.find((e) => sameDay(startOf(e), now)) ??
        matched.find((e) => startOf(e) >= weekStart);
      stats.set(c.key, { tonightCount, weekCount: week.length, next });
    }
    return stats;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted]);
  const visibleCategories = CATEGORIES.filter((c) => (catStats.get(c.key)?.weekCount ?? 0) > 0);
  const weekTotal = useMemo(
    () => sorted.filter((e) => { const t = startOf(e); return t >= weekStart && t < weekEnd; }).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted]
  );

  const savedEvents = useMemo(() => sorted.filter((e) => saved.has(e.id)), [sorted, saved]);
  const tailored = useMemo(() => {
    const unsaved = sorted.filter((e) => !saved.has(e.id));
    if (!savedEvents.length) return unsaved.slice(0, 3);
    const cats = new Set(savedEvents.map((e) => catOf(e)?.key).filter(Boolean));
    const pref = unsaved.filter((e) => cats.has(catOf(e)?.key));
    return (pref.length ? [...pref, ...unsaved.filter((e) => !pref.includes(e))] : unsaved).slice(0, 3);
  }, [sorted, saved, savedEvents]);

  function toggleSave(id: string) {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const dateLine = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  function EventRow({ e, showDay }: { e: EventItem; showDay?: boolean }) {
    const isSaved = saved.has(e.id);
    const d = startOf(e);
    return (
      <View style={styles.row}>
        <View style={styles.rowLeft}>
          <Text style={styles.rowTime}>{fmtTime(d)}</Text>
          <Text style={styles.rowPrice}>{e.priceLabel}</Text>
          {showDay ? <Text style={styles.rowDay}>{fmtDayLabel(d)}</Text> : null}
        </View>
        <Pressable style={styles.rowMid} onPress={() => router.replace("/(tabs)/events")}>
          <Text numberOfLines={1} style={styles.rowTitle}>{e.title}</Text>
          <Text numberOfLines={1} style={styles.rowSub}>{venueName(e)}</Text>
        </Pressable>
        <Pressable onPress={() => toggleSave(e.id)} hitSlop={8}>
          {isSaved ? (
            <LinearGradient colors={GRAD} style={styles.bookmarkOn}>
              <Ionicons name="bookmark" size={16} color="#FFFFFF" />
            </LinearGradient>
          ) : (
            <View style={styles.bookmarkOff}>
              <Ionicons name="bookmark-outline" size={16} color={C.dim} />
            </View>
          )}
        </Pressable>
      </View>
    );
  }

  if (!fontsLoaded) {
    return <View style={styles.bg} />;
  }

  return (
    <View style={styles.bg}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={styles.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* Header — mockup: gradient tile + white pin, serif wordmark */}
          <View style={styles.brandRow}>
            <LinearGradient colors={GRAD} style={styles.logoTile}>
              <Ionicons name="location" size={18} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.wordmark}>Bownd</Text>
            <View style={{ flex: 1 }} />
            <View style={styles.premiumPill}>
              <Text style={styles.premiumPillText}>Premium concept</Text>
            </View>
          </View>
          <Text style={styles.h1}>{greeting}, Markwing.</Text>
          <View style={styles.subline}>
            <Text style={styles.subText}>{dateLine} · Kansas City</Text>
            <View style={styles.gradDot} />
            <Text style={styles.subStrong}>{events.length} events live now</Text>
            <Text style={styles.subText}>9 standing categories + the seasonal slot, always on</Text>
          </View>

          {/* Featured hero — NYE at Union Station, as in the mockup */}
          <ImageBackground source={IMG.union} style={styles.hero} imageStyle={styles.heroImg}>
            <LinearGradient colors={["rgba(10,6,22,0.05)", "rgba(10,6,22,0.55)", "rgba(10,6,22,0.96)"]} locations={[0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
            <View style={styles.heroBody}>
              <Text style={styles.eyebrow}>Featured · New Year's Eve</Text>
              <Text style={styles.heroTitle}>{HERO.title}</Text>
              <View style={styles.metaRow}>
                <Ionicons name="location" size={14} color={C.gold} />
                <Text style={styles.metaText}>{HERO.venue} · {HERO.neighborhood} · {HERO.dayLabel} · {HERO.time} · {HERO.price}</Text>
              </View>
              {width >= 640 ? <Text style={styles.heroNote}>{HERO.note}</Text> : null}
              <Pressable onPress={() => setHeroSaved((v) => !v)} style={styles.savePillWrap}>
                {heroSaved ? (
                  <LinearGradient colors={GRAD} style={styles.savePillGradBtn}>
                    <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                    <Text style={styles.savePillTextOn}>Saved to your night</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.savePillBtn}>
                    <Ionicons name="bookmark-outline" size={16} color={C.onAccent} />
                    <Text style={styles.savePillText}>Save the date</Text>
                  </View>
                )}
              </Pressable>
            </View>
          </ImageBackground>

          {/* Tonight in KC */}
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Tonight in KC</Text>
              <Text style={styles.panelRight}>{tonight.length} events{catFilter ? ` · ${CATEGORIES.find((c) => c.key === catFilter)?.name}` : ""}</Text>
            </View>
            {catFilter ? (
              <Pressable onPress={() => setCatFilter(null)} style={styles.clearPill}>
                <Text style={styles.clearPillText}>Clear {CATEGORIES.find((c) => c.key === catFilter)?.name} filter</Text>
              </Pressable>
            ) : null}
            {tonight.length ? tonight.map((e, i) => (
              <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                <EventRow e={e} />
              </View>
            )) : (
              <Text style={styles.emptyText}>
                {catFilter ? "Nothing in this category tonight — it's back tomorrow." : "Nothing on the board tonight — tomorrow is below."}
              </Text>
            )}
            <Pressable onPress={() => setShowTomorrow((v) => !v)} style={styles.tomorrowBtn}>
              <Ionicons name="calendar-outline" size={16} color={C.goldBright} />
              <Text style={styles.tomorrowText}>{showTomorrow ? "Hide tomorrow" : `Tomorrow — ${tomorrow.length} more`}</Text>
              <Ionicons name={showTomorrow ? "chevron-up" : "chevron-down"} size={16} color={C.goldBright} />
            </Pressable>
            {showTomorrow ? (
              tomorrow.length ? tomorrow.map((e, i) => (
                <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                  <EventRow e={e} />
                </View>
              )) : <Text style={styles.emptyText}>Nothing in this category tomorrow.</Text>
            ) : null}
          </View>

          {/* Spotlight — ONE header only: the eyebrow inside the image
              (rework directive: fix the doubled Spotlight header). */}
          {spot ? (
            <ImageBackground source={spotlightImage(spot)} style={styles.spotHero} imageStyle={styles.heroImg}>
              <LinearGradient colors={["rgba(10,6,22,0.05)", "rgba(10,6,22,0.55)", "rgba(10,6,22,0.96)"]} locations={[0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={styles.spotTop}>
                <Text style={styles.eyebrow}>Spotlight{catOf(spot) ? ` · ${catOf(spot)!.name}` : ""}</Text>
                {spotlights.length > 1 ? (
                  <View style={styles.spotNav}>
                    <Pressable style={styles.navBtn} onPress={() => setSpotIdx((spotIdx - 1 + spotlights.length) % spotlights.length)}>
                      <Ionicons name="chevron-back" size={18} color={C.text} />
                    </Pressable>
                    <Pressable style={styles.navBtn} onPress={() => setSpotIdx((spotIdx + 1) % spotlights.length)}>
                      <Ionicons name="chevron-forward" size={18} color={C.text} />
                    </Pressable>
                  </View>
                ) : null}
              </View>
              <View style={styles.heroBody}>
                <Text style={styles.spotTitle}>{spot.title}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="location" size={14} color={C.gold} />
                  <Text style={styles.metaText}>{venueName(spot)} · {fmtDay(startOf(spot))} · {fmtTime(startOf(spot))} · {spot.priceLabel}</Text>
                </View>
                <View style={styles.spotBottom}>
                  <Pressable onPress={() => toggleSave(spot.id)} style={styles.savePillWrap}>
                    {saved.has(spot.id) ? (
                      <LinearGradient colors={GRAD} style={styles.savePillGradBtn}>
                        <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                        <Text style={styles.savePillTextOn}>Saved to your night</Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.savePillBtn}>
                        <Ionicons name="bookmark-outline" size={16} color={C.onAccent} />
                        <Text style={styles.savePillText}>Save the date</Text>
                      </View>
                    )}
                  </Pressable>
                  {spotlights.length > 1 ? (
                    <View style={styles.dots}>
                      {spotlights.map((s, i) => (
                        <Pressable key={s.id} onPress={() => setSpotIdx(i)}>
                          <View style={[styles.dot, i === Math.min(spotIdx, spotlights.length - 1) ? styles.dotOn : styles.dotOff]} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            </ImageBackground>
          ) : (
            <View style={[styles.panel, styles.spotEmpty]}>
              <Text style={styles.eyebrow}>Spotlight</Text>
              <Text style={styles.emptyText}>Nothing in the spotlight for this category — clear the filter to see this week's picks.</Text>
            </View>
          )}

          {/* Featured */}
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Featured</Text>
              <Text style={styles.panelRight}>Editor's picks</Text>
            </View>
            {featuredList.length ? featuredList.map((e, i) => (
              <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                <EventRow e={e} showDay />
              </View>
            )) : (
              <Text style={styles.emptyText}>No featured picks in this category this week.</Text>
            )}
          </View>

          {/* Always on — per-category counts/Next from the feed; categories
              with no feed events this week are omitted, never shown as 0. */}
          <Text style={styles.sectionTitle}>Always on</Text>
          <Text style={styles.sectionSub}>Nine standing categories plus one seasonal slot that rotates instead of emptying — every slot has something tonight.</Text>
          <View style={styles.catGrid}>
            {visibleCategories.map((c) => {
              const st = catStats.get(c.key)!;
              const active = catFilter === c.key;
              return (
                <Pressable key={c.key} onPress={() => setCatFilter(active ? null : c.key)} style={[styles.catCard, active && styles.catCardActive]}>
                  {c.photo ? (
                    <ImageBackground source={c.photo} style={styles.catPhoto} imageStyle={styles.catPhotoImg}>
                      <LinearGradient colors={["rgba(24,16,41,0.1)", "rgba(24,16,41,0.9)"]} style={StyleSheet.absoluteFill} />
                      <View style={styles.catPhotoMeta}>
                        <Ionicons name={c.icon as any} size={15} color={C.goldBright} />
                        <Text style={styles.catCadencePhoto}>{c.cadence.toUpperCase()}</Text>
                      </View>
                    </ImageBackground>
                  ) : (
                    <View style={styles.catIconZone}>
                      <Ionicons name={c.icon as any} size={30} color={C.gold} />
                      <Text style={styles.catCadenceIcon}>{c.cadence.toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={styles.catBody}>
                    <View style={styles.catNameRow}>
                      <Text style={styles.catName}>{c.name}</Text>
                      <View style={styles.catCountBlock}>
                        <Text style={styles.catCount}>{st.tonightCount}</Text>
                        <Text style={styles.catCountSub}>tonight · {st.weekCount} this week</Text>
                      </View>
                    </View>
                    {st.next ? <Text numberOfLines={1} style={styles.catNext}>Next: {st.next.title} · {fmtTime(startOf(st.next))}</Text> : null}
                    {c.seasonalNote ? <Text style={styles.catSeasonal}>{c.seasonalNote}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
            <Pressable onPress={() => setCatFilter(null)} style={styles.allCard}>
              <LinearGradient colors={GRAD} style={styles.allCardGrad}>
                <Text style={styles.allEyebrow}>ALL OF KANSAS CITY</Text>
                <Text style={styles.allCount}>{weekTotal}</Text>
                <Text style={styles.allText}>events on the board this week — every category included</Text>
              </LinearGradient>
            </Pressable>
          </View>

          {/* Rewards */}
          <View style={[styles.panel, { marginTop: 24 }]}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Rewards</Text>
              <Text style={styles.panelRight}>Bownd Rewards</Text>
            </View>
            <View style={styles.tierTabs}>
              {(Object.keys(TIERS) as TierKey[]).map((k) => (
                <Pressable key={k} onPress={() => setTier(k)} style={[styles.tierTab, tier === k && styles.tierTabOn]}>
                  <Text style={[styles.tierTabText, tier === k && styles.tierTabTextOn]}>{TIERS[k].label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.priceBig}>{TIERS[tier].price}</Text>
              <Text style={styles.priceLabel}>{TIERS[tier].label.toUpperCase()} TIER</Text>
            </View>
            <Text style={styles.tierBlurb}>{TIERS[tier].blurb}</Text>
            <View style={styles.perkBox}>
              <View style={styles.metaRow}>
                <Ionicons name="gift-outline" size={18} color={C.gold} />
                <Text style={styles.perkTitle}>This quarter's partner perk</Text>
              </View>
              <Text style={styles.perkText}>One free perk at any Bownd partner, every quarter, on paid tiers.</Text>
              <Pressable
                disabled={tier === "free" || perkClaimed}
                onPress={() => setPerkClaimed(true)}
                style={[styles.perkBtn, (tier === "free" || perkClaimed) && styles.perkBtnOff]}
              >
                <Text style={styles.perkBtnText}>{perkClaimed ? "Perk in your wallet" : tier === "free" ? "Included with Plus & VIP" : "Claim this quarter's perk"}</Text>
              </Pressable>
            </View>
          </View>

          {/* Tailored for you */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Tailored for you</Text>
            <Text style={styles.tailoredSub}>
              {savedEvents.length
                ? `Because you're into ${[...new Set(savedEvents.map((e) => catOf(e)?.name).filter(Boolean))].join(", ") || "your saved picks"}.`
                : "Popular picks for this weekend — save a few and this tunes itself to you."}
            </Text>
            {tailored.map((e, i) => (
              <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                <EventRow e={e} />
              </View>
            ))}
          </View>

          {/* Your night */}
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Your night</Text>
              <Text style={styles.panelRight}>{savedEvents.length + (heroSaved ? 1 : 0)} saved</Text>
            </View>
            {heroSaved ? (
              <View style={styles.savedRow}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.rowTitle}>{HERO.title}</Text>
                  <Text numberOfLines={1} style={styles.rowSub}>{HERO.venue} · {HERO.dayLabel} · {HERO.time}</Text>
                </View>
                <Pressable onPress={() => setHeroSaved(false)} hitSlop={8}>
                  <LinearGradient colors={GRAD} style={styles.bookmarkOn}>
                    <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                  </LinearGradient>
                </Pressable>
              </View>
            ) : null}
            {savedEvents.length ? (
              savedEvents.map((e) => (
                <View key={e.id} style={styles.savedRow}>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.rowTitle}>{e.title}</Text>
                    <Text numberOfLines={1} style={styles.rowSub}>{venueName(e)} · {fmtDay(startOf(e))} · {fmtTime(startOf(e))}</Text>
                  </View>
                  <Pressable onPress={() => toggleSave(e.id)} hitSlop={8}>
                    <LinearGradient colors={GRAD} style={styles.bookmarkOn}>
                      <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                    </LinearGradient>
                  </Pressable>
                </View>
              ))
            ) : !heroSaved ? (
              <Text style={styles.emptyText}>Nothing saved yet. Tap the bookmark on any event — tonight, the weekend, the big one up top — and it lands here as your plan.</Text>
            ) : null}
          </View>

          {/* This weekend */}
          <View style={[styles.panel, { marginTop: 24 }]}>
            <View style={styles.weekendHead}>
              <Text style={styles.sectionTitleSmall}>This weekend</Text>
              <Text style={styles.weekendRange}>{weekend.range} · {weekend.count} events</Text>
            </View>
            {weekend.groups.length ? weekend.groups.map((g) => (
              <View key={g.label} style={{ marginTop: 10 }}>
                <Text style={styles.dayHead}>{g.label}</Text>
                {g.items.map((e, i) => (
                  <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                    <EventRow e={e} />
                  </View>
                ))}
              </View>
            )) : (
              <Text style={styles.emptyText}>Nothing in this category this weekend.</Text>
            )}
          </View>

          <Text style={styles.footer}>Bownd — every event, every category, always on. Listings come from the live Bownd feed.</Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32 },

  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  logoTile: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  wordmark: { fontFamily: SERIF, fontSize: 26, letterSpacing: 0.5, color: C.text },
  premiumPill: { borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  premiumPillText: { fontFamily: SANS_SB, color: C.goldBright, fontSize: 12 },
  h1: { fontFamily: SERIF, fontSize: 36, lineHeight: 38, color: C.text, marginTop: 22 },
  subline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 },
  subText: { fontFamily: SANS, color: C.dim, fontSize: 14 },
  subStrong: { fontFamily: SANS_B, color: C.text, fontSize: 14 },
  gradDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#7A3DFF" },

  hero: { height: 340, borderRadius: 18, overflow: "hidden", marginTop: 18, justifyContent: "flex-end", borderWidth: 1, borderColor: C.border },
  heroImg: { borderRadius: 18 },
  heroBody: { padding: 20 },
  heroNote: { fontFamily: SANS, color: C.dim, fontSize: 14, marginTop: 8, maxWidth: 448 },
  eyebrow: { fontFamily: SANS_XB, color: C.goldBright, fontSize: 12, letterSpacing: 2.16, textTransform: "uppercase" },
  heroTitle: { fontFamily: SERIF, fontSize: 30, lineHeight: 33, color: C.text, marginTop: 8 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  metaText: { fontFamily: SANS, color: C.dim, fontSize: 13, flexShrink: 1 },
  savePillWrap: { alignSelf: "flex-start", marginTop: 14, borderRadius: 999, overflow: "hidden" },
  savePillBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10 },
  savePillGradBtn: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10 },
  savePillText: { fontFamily: SANS_B, color: C.onAccent, fontSize: 14 },
  savePillTextOn: { fontFamily: SANS_B, color: "#FFFFFF", fontSize: 14 },

  panel: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: 20, marginTop: 16 },
  panelHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 },
  panelTitle: { fontFamily: SERIF, fontSize: 24, color: C.text },
  panelRight: { fontFamily: SANS_SB, color: C.dim, fontSize: 12 },
  clearPill: { alignSelf: "flex-start", borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 8 },
  clearPillText: { fontFamily: SANS_SB, color: C.goldBright, fontSize: 12 },

  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 10 },
  rowDivider: { borderTopWidth: 1, borderTopColor: C.borderSoft },
  rowLeft: { width: 74 },
  rowTime: { fontFamily: SANS_B, color: C.text, fontSize: 14 },
  rowPrice: { fontFamily: SANS_SB, color: C.goldBright, fontSize: 12, marginTop: 2 },
  rowDay: { fontFamily: SANS_SB, color: C.dim, fontSize: 11, marginTop: 2 },
  rowMid: { flex: 1 },
  rowTitle: { fontFamily: SANS_SB, color: C.text, fontSize: 15 },
  rowSub: { fontFamily: SANS, color: C.dim, fontSize: 13, marginTop: 2 },
  bookmarkOff: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  bookmarkOn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  tomorrowBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12 },
  tomorrowText: { fontFamily: SANS_B, color: C.goldBright, fontSize: 14 },

  spotHero: { height: 300, borderRadius: 18, overflow: "hidden", marginTop: 16, justifyContent: "space-between", borderWidth: 1, borderColor: C.border },
  spotEmpty: { minHeight: 300, justifyContent: "center" },
  spotTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: 20 },
  spotNav: { flexDirection: "row", gap: 8 },
  navBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(10,6,22,0.55)", alignItems: "center", justifyContent: "center" },
  spotTitle: { fontFamily: SERIF, fontSize: 30, lineHeight: 33, color: C.text, marginTop: 8 },
  spotBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  dotOn: { width: 24, backgroundColor: C.gold },
  dotOff: { width: 8, backgroundColor: "rgba(255,255,255,0.35)" },

  sectionTitle: { fontFamily: SERIF, fontSize: 30, color: C.text, marginTop: 34 },
  sectionTitleSmall: { fontFamily: SERIF, fontSize: 30, color: C.text },
  sectionSub: { fontFamily: SANS, color: C.dim, fontSize: 14, marginTop: 6, maxWidth: 520 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  catCard: { width: "48%", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, overflow: "hidden" },
  catCardActive: { borderColor: C.gold, backgroundColor: C.surfaceRaised },
  catPhoto: { height: 96, justifyContent: "flex-end", padding: 10 },
  catPhotoImg: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  catPhotoMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  catCadencePhoto: { fontFamily: SANS_XB, color: C.goldBright, fontSize: 11, letterSpacing: 1 },
  catIconZone: { height: 96, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", padding: 14 },
  catCadenceIcon: { fontFamily: SANS_XB, color: C.dim, fontSize: 10, letterSpacing: 1, flexShrink: 1, textAlign: "right" },
  catBody: { padding: 14 },
  catNameRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  catName: { fontFamily: SERIF, fontSize: 20, color: C.text, flex: 1 },
  catCountBlock: { width: 84, flexShrink: 0 },
  weekendHead: { marginBottom: 6 },
  weekendRange: { fontFamily: SANS_SB, color: C.dim, fontSize: 12, marginTop: 4 },
  catCount: { fontFamily: SERIF, fontSize: 22, color: C.goldBright, textAlign: "right" },
  catCountSub: { fontFamily: SANS_SB, color: C.dim, fontSize: 11, textAlign: "right", marginTop: 2 },
  catNext: { fontFamily: SANS, color: C.dim, fontSize: 13, marginTop: 8 },
  catSeasonal: { fontFamily: SANS_SB, color: C.goldBright, fontSize: 12, marginTop: 6 },
  allCard: { width: "48%", borderRadius: 18, overflow: "hidden", minHeight: 168 },
  allCardGrad: { flex: 1, padding: 16, justifyContent: "center" },
  allEyebrow: { fontFamily: SANS_XB, color: "#FFFFFF", fontSize: 11, letterSpacing: 2 },
  allCount: { fontFamily: SERIF, fontSize: 36, color: "#FFFFFF", marginTop: 6 },
  allText: { fontFamily: SANS, color: "#FFFFFF", fontSize: 13, marginTop: 4 },

  tierTabs: { flexDirection: "row", borderWidth: 1, borderColor: C.border, borderRadius: 999, padding: 4, marginTop: 10 },
  tierTab: { flex: 1, borderRadius: 999, alignItems: "center", paddingVertical: 8 },
  tierTabOn: { backgroundColor: C.gold },
  tierTabText: { fontFamily: SANS_SB, color: C.dim, fontSize: 14 },
  tierTabTextOn: { fontFamily: SANS_B, color: C.onAccent },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 16 },
  priceBig: { fontFamily: SERIF, fontSize: 30, color: C.text },
  priceLabel: { fontFamily: SANS_XB, color: C.dim, fontSize: 11, letterSpacing: 1.5 },
  tierBlurb: { fontFamily: SANS, color: C.dim, fontSize: 14, marginTop: 8 },
  perkBox: { backgroundColor: C.surfaceRaised, borderWidth: 1, borderColor: C.borderSoft, borderRadius: 12, padding: 16, marginTop: 16 },
  perkTitle: { fontFamily: SANS_B, color: C.text, fontSize: 15 },
  perkText: { fontFamily: SANS, color: C.dim, fontSize: 13, marginTop: 8 },
  perkBtn: { alignSelf: "flex-start", backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 12 },
  perkBtnOff: { opacity: 0.45 },
  perkBtnText: { fontFamily: SANS_B, color: C.onAccent, fontSize: 13 },

  tailoredSub: { fontFamily: SANS, color: C.dim, fontSize: 14, marginTop: 6, marginBottom: 4 },
  savedRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  emptyText: { fontFamily: SANS, color: C.dim, fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  dayHead: { fontFamily: SERIF_MED, fontSize: 20, color: C.goldBright, marginBottom: 2 },
  footer: { fontFamily: SANS, color: C.dimStrong, fontSize: 12, textAlign: "center", marginTop: 34, borderTopWidth: 1, borderTopColor: C.borderSoft, paddingTop: 14 },
});
