// app/(tabs)/home.tsx
// Bownd Home — premium dashboard (owner-designated mockup: Space bownd-premium-dashboard).
// Home screen ONLY was changed (Forge job cdcfb7a4, owner command 2026-12-14).
// Data wiring is unchanged: events come from fetchEvents() (Firestore when
// configured, else the bundled data) — the existing published pool, never
// mockup sample listings. Feed canon: Home identical for everyone; only
// Tailored For You and Your Night (saved) are per-person.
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
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import { EVENTS, EventItem } from "../../data/events";
import { VENUES } from "../../data/venues";
import { fetchEvents } from "../../lib/store";

// ---- Locked premium identity (mockup theme.css) ----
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
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" });

// NOTE: the mockup's 5 owned photos (union-station-night, rooftop-party,
// karaoke, comedy-club, run-club) live in the mockup Space's source, not in
// this repo — they were not copied in this run. Heroes use the app's existing
// home-bg.jpg and category cards use icon zones until the photos are added to
// the repo as a separate asset step (see delivery proof, visual gaps).
const IMG = {
  union: require("../../assets/backgrounds/home-bg.jpg"),
  pin: require("../../assets/logo-pin.png"),
};

// ---- Category set (filed, verbatim) ----
type CatDef = {
  key: string;
  name: string;
  cadence: string;
  icon: string;
  photo?: any;
  keywords: string[];
  seasonalNote?: string;
};
const CATEGORIES: CatDef[] = [
  { key: "trivia", name: "Trivia", cadence: "Every weeknight", icon: "bulb-outline", keywords: ["trivia", "quiz"] },
  { key: "karaoke", name: "Karaoke", cadence: "Nightly", icon: "mic-outline", keywords: ["karaoke"] },
  { key: "comedy", name: "Comedy", cadence: "Nightly", icon: "happy-outline", keywords: ["comedy", "mic madness", "improv", "stand-up", "standup"] },
  { key: "run", name: "Run Clubs", cadence: "Mornings & evenings", icon: "footsteps-outline", keywords: ["run", "5k", "jog"] },
  { key: "dance", name: "Dance", cadence: "Nightly", icon: "musical-notes-outline", keywords: ["dance", "dj", "salsa", "bachata", "two-step", "disco"] },
  { key: "bingo", name: "Music Bingo", cadence: "Every weeknight", icon: "disc-outline", keywords: ["bingo"] },
  { key: "music", name: "Live Music", cadence: "Nightly", icon: "musical-note-outline", keywords: ["jazz", "live", "music", "band", "trio", "revue", "concert"] },
  { key: "watch", name: "Watch Parties", cadence: "Game days", icon: "tv-outline", keywords: ["watch", "football", "chiefs", "game"] },
  { key: "food", name: "Food & Drink", cadence: "Daily", icon: "restaurant-outline", keywords: ["food", "taco", "wine", "tasting", "brunch", "market", "cocktail", "dinner", "dessert", "stroll"] },
  { key: "seasonal", name: "Holiday Pop-Ups", cadence: "Seasonal slot · Nov – Jan", icon: "sparkles-outline", keywords: ["holiday", "winter", "christmas", "krampus", "pop-up", "popup"], seasonalNote: "Next: Spring Markets & Gardens in February" },
];

function catOf(e: EventItem): CatDef | null {
  const hay = (e.title + " " + (e.vibeTags || []).join(" ")).toLowerCase();
  return CATEGORIES.find((c) => c.keywords.some((k) => hay.includes(k))) ?? null;
}
function matchesCat(e: EventItem, key: string | null) {
  if (!key) return true;
  const c = catOf(e);
  return c?.key === key;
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
  const [events, setEvents] = useState<EventItem[]>(EVENTS);
  const [saved, setSaved] = useState<Set<string>>(new Set());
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

  const tonight = useMemo(() => {
    const t = sorted.filter((e) => sameDay(startOf(e), now) && matchesCat(e, catFilter));
    return t.length ? t : sorted.filter((e) => matchesCat(e, catFilter)).slice(0, 11);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted, catFilter]);
  const tomorrow = useMemo(
    () => sorted.filter((e) => sameDay(startOf(e), tomorrowDate) && matchesCat(e, catFilter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted, catFilter]
  );

  const hero = useMemo(() => {
    return (
      sorted.find((e) => /new year/i.test(e.title)) ??
      sorted.find((e) => venueName(e) === "Union Station") ??
      sorted.find((e) => e.category === "featured") ??
      sorted[0]
    );
  }, [sorted]);

  const spotlights = useMemo(() => {
    const s = sorted.filter((e) => e.category === "spotlight" && matchesCat(e, catFilter));
    return s.length ? s : sorted.filter((e) => matchesCat(e, catFilter)).slice(0, 3);
  }, [sorted, catFilter]);
  const spot = spotlights[Math.min(spotIdx, Math.max(spotlights.length - 1, 0))];

  const featuredList = useMemo(() => {
    const f = sorted.filter((e) => e.category === "featured" && matchesCat(e, catFilter));
    return (f.length ? f : sorted.filter((e) => matchesCat(e, catFilter))).slice(0, 5);
  }, [sorted, catFilter]);

  const weekend = useMemo(() => {
    // Coming Fri–Sun window; fall back to the next three event days.
    const d = new Date(now);
    const dow = d.getDay();
    const toFri = (5 - dow + 7) % 7;
    const fri = new Date(d); fri.setDate(d.getDate() + toFri); fri.setHours(0, 0, 0, 0);
    const sun = new Date(fri); sun.setDate(fri.getDate() + 2); sun.setHours(23, 59, 59, 999);
    let inWin = sorted.filter((e) => { const t = startOf(e); return t >= fri && t <= sun && matchesCat(e, catFilter); });
    if (!inWin.length) inWin = sorted.filter((e) => matchesCat(e, catFilter)).slice(0, 9);
    const groups = new Map<string, { label: string; items: EventItem[] }>();
    for (const e of inWin) {
      const sd = startOf(e);
      const k = sd.toDateString();
      if (!groups.has(k)) groups.set(k, { label: sd.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), items: [] });
      groups.get(k)!.items.push(e);
    }
    return { groups: [...groups.values()], count: inWin.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted, catFilter]);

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
  const greeting = hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";

  function EventRow({ e, showDay }: { e: EventItem; showDay?: boolean }) {
    const isSaved = saved.has(e.id);
    const d = startOf(e);
    return (
      <View style={styles.row}>
        <View style={styles.rowLeft}>
          <Text style={styles.rowTime}>{fmtTime(d)}</Text>
          <Text style={styles.rowPrice}>{e.priceLabel}</Text>
          {showDay ? <Text style={styles.rowDay}>{fmtDay(d)}</Text> : null}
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

  return (
    <View style={styles.bg}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={styles.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* Header */}
          <View style={styles.brandRow}>
            <LinearGradient colors={GRAD} style={styles.logoTile}>
              <Image source={IMG.pin} style={styles.logoPin} resizeMode="contain" />
            </LinearGradient>
            <Text style={styles.wordmark}>Bownd</Text>
            <View style={{ flex: 1 }} />
            <View style={styles.premiumPill}>
              <Text style={styles.premiumPillText}>Premium</Text>
            </View>
          </View>
          <Text style={styles.h1}>{greeting}</Text>
          <View style={styles.subline}>
            <Text style={styles.subText}>{dateLine} · Kansas City</Text>
            <View style={styles.gradDot} />
            <Text style={styles.subStrong}>{events.length} events live now</Text>
            <Text style={styles.subText}>9 standing categories + the seasonal slot, always on</Text>
          </View>

          {/* Featured hero */}
          {hero ? (
            <ImageBackground source={IMG.union} style={styles.hero} imageStyle={styles.heroImg}>
              <LinearGradient colors={["rgba(10,6,22,0.05)", "rgba(10,6,22,0.55)", "rgba(10,6,22,0.96)"]} locations={[0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={styles.heroBody}>
                <Text style={styles.eyebrow}>Featured{hero.category === "featured" ? "" : ""}</Text>
                <Text style={styles.heroTitle}>{hero.title}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="location" size={14} color={C.gold} />
                  <Text style={styles.metaText}>{venueName(hero)} · {fmtDay(startOf(hero))} · {fmtTime(startOf(hero))} · {hero.priceLabel}</Text>
                </View>
                <Pressable onPress={() => toggleSave(hero.id)} style={[styles.savePill, saved.has(hero.id) && { backgroundColor: "transparent" }]}>
                  {saved.has(hero.id) ? (
                    <LinearGradient colors={GRAD} style={styles.savePillGrad}>
                      <Text style={styles.savePillTextOn}>Saved to your night</Text>
                    </LinearGradient>
                  ) : (
                    <Text style={styles.savePillText}>Save the date</Text>
                  )}
                </Pressable>
              </View>
            </ImageBackground>
          ) : null}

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
            {tonight.map((e, i) => (
              <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                <EventRow e={e} />
              </View>
            ))}
            {tomorrow.length ? (
              <>
                <Pressable onPress={() => setShowTomorrow((v) => !v)} style={styles.tomorrowBtn}>
                  <Ionicons name="calendar-outline" size={16} color={C.goldBright} />
                  <Text style={styles.tomorrowText}>Tomorrow — {tomorrow.length} more</Text>
                  <Ionicons name={showTomorrow ? "chevron-up" : "chevron-down"} size={16} color={C.goldBright} />
                </Pressable>
                {showTomorrow ? tomorrow.map((e, i) => (
                  <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                    <EventRow e={e} />
                  </View>
                )) : null}
              </>
            ) : null}
          </View>

          {/* Spotlight */}
          {spot ? (
            <ImageBackground source={spotlightImage(spot)} style={styles.spotHero} imageStyle={styles.heroImg}>
              <LinearGradient colors={["rgba(10,6,22,0.05)", "rgba(10,6,22,0.55)", "rgba(10,6,22,0.96)"]} locations={[0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={styles.spotTop}>
                <Text style={styles.eyebrow}>Spotlight{catOf(spot) ? ` · ${catOf(spot)!.name}` : ""}</Text>
                <View style={styles.spotNav}>
                  <Pressable style={styles.navBtn} onPress={() => setSpotIdx((spotIdx - 1 + spotlights.length) % spotlights.length)}>
                    <Ionicons name="chevron-back" size={18} color={C.text} />
                  </Pressable>
                  <Pressable style={styles.navBtn} onPress={() => setSpotIdx((spotIdx + 1) % spotlights.length)}>
                    <Ionicons name="chevron-forward" size={18} color={C.text} />
                  </Pressable>
                </View>
              </View>
              <View style={styles.heroBody}>
                <Text style={styles.spotTitle}>{spot.title}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="location" size={14} color={C.gold} />
                  <Text style={styles.metaText}>{venueName(spot)} · {fmtDay(startOf(spot))} · {fmtTime(startOf(spot))} · {spot.priceLabel}</Text>
                </View>
                <View style={styles.spotBottom}>
                  <Pressable onPress={() => toggleSave(spot.id)} style={styles.savePill}>
                    <Text style={styles.savePillText}>{saved.has(spot.id) ? "Saved to your night" : "Save the date"}</Text>
                  </Pressable>
                  <View style={styles.dots}>
                    {spotlights.map((s, i) => (
                      <Pressable key={s.id} onPress={() => setSpotIdx(i)}>
                        <View style={[styles.dot, i === Math.min(spotIdx, spotlights.length - 1) ? styles.dotOn : styles.dotOff]} />
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>
            </ImageBackground>
          ) : null}

          {/* Featured */}
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>Featured</Text>
              <Text style={styles.panelRight}>Editor's picks</Text>
            </View>
            {featuredList.map((e, i) => (
              <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                <EventRow e={e} showDay />
              </View>
            ))}
          </View>

          {/* Always on */}
          <Text style={styles.sectionTitle}>Always on</Text>
          <Text style={styles.sectionSub}>Nine standing categories plus one seasonal slot that rotates instead of emptying — every slot has something tonight.</Text>
          <View style={styles.catGrid}>
            {CATEGORIES.map((c) => {
              const matched = sorted.filter((e) => catOf(e)?.key === c.key);
              const tonightCount = matched.filter((e) => sameDay(startOf(e), now)).length;
              const next = matched[0];
              const active = catFilter === c.key;
              return (
                <Pressable key={c.key} onPress={() => setCatFilter(active ? null : c.key)} style={[styles.catCard, active && styles.catCardActive]}>
                  {c.photo ? (
                    <ImageBackground source={c.photo} style={styles.catPhoto} imageStyle={styles.catPhotoImg}>
                      <LinearGradient colors={["rgba(10,6,22,0)", "rgba(10,6,22,0.85)"]} style={StyleSheet.absoluteFill} />
                      <Text style={styles.catCadencePhoto}>{c.cadence.toUpperCase()}</Text>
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
                      <Text style={styles.catCount}>{tonightCount}</Text>
                    </View>
                    <Text style={styles.catCountSub}>tonight · {matched.length} this week</Text>
                    {next ? <Text numberOfLines={1} style={styles.catNext}>Next: {next.title} · {fmtTime(startOf(next))}</Text> : <Text style={styles.catNext}>Next: —</Text>}
                    {c.seasonalNote ? <Text style={styles.catSeasonal}>{c.seasonalNote}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
            <Pressable onPress={() => setCatFilter(null)} style={styles.allCard}>
              <LinearGradient colors={GRAD} style={styles.allCardGrad}>
                <Text style={styles.allEyebrow}>ALL OF KANSAS CITY</Text>
                <Text style={styles.allCount}>{events.length}</Text>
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
              <Text style={styles.panelRight}>{savedEvents.length} saved</Text>
            </View>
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
            ) : (
              <Text style={styles.emptyText}>Nothing saved yet. Tap the bookmark on any event — tonight, the weekend, the big one up top — and it lands here as your plan.</Text>
            )}
          </View>

          {/* This weekend */}
          <View style={[styles.panel, { marginTop: 24 }]}>
            <View style={styles.panelHead}>
              <Text style={styles.sectionTitleSmall}>This weekend</Text>
              <Text style={styles.panelRight}>{weekend.count} events</Text>
            </View>
            {weekend.groups.map((g) => (
              <View key={g.label} style={{ marginTop: 10 }}>
                <Text style={styles.dayHead}>{g.label}</Text>
                {g.items.map((e, i) => (
                  <View key={e.id} style={i > 0 ? styles.rowDivider : undefined}>
                    <EventRow e={e} />
                  </View>
                ))}
              </View>
            ))}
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
  logoPin: { width: 20, height: 20 },
  wordmark: { fontFamily: SERIF, fontSize: 26, fontWeight: "600", letterSpacing: 0.5, color: C.text },
  premiumPill: { borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  premiumPillText: { color: C.goldBright, fontSize: 12, fontWeight: "600" },
  h1: { fontFamily: SERIF, fontSize: 36, lineHeight: 38, fontWeight: "600", color: C.text, marginTop: 22 },
  subline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 },
  subText: { color: C.dim, fontSize: 14 },
  subStrong: { color: C.text, fontSize: 14, fontWeight: "700" },
  gradDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#7A3DFF" },

  hero: { height: 340, borderRadius: 18, overflow: "hidden", marginTop: 18, justifyContent: "flex-end", borderWidth: 1, borderColor: C.border },
  heroImg: { borderRadius: 18 },
  heroBody: { padding: 20 },
  eyebrow: { color: C.goldBright, fontSize: 12, fontWeight: "700", letterSpacing: 2.16, textTransform: "uppercase" },
  heroTitle: { fontFamily: SERIF, fontSize: 30, lineHeight: 33, fontWeight: "600", color: C.text, marginTop: 8 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  metaText: { color: C.dim, fontSize: 13, flexShrink: 1 },
  savePill: { alignSelf: "flex-start", backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10, marginTop: 14, overflow: "hidden" },
  savePillGrad: { paddingHorizontal: 20, paddingVertical: 10, margin: -20 },
  savePillText: { color: C.onAccent, fontWeight: "700", fontSize: 14 },
  savePillTextOn: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },

  panel: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: 20, marginTop: 16 },
  panelHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 },
  panelTitle: { fontFamily: SERIF, fontSize: 24, fontWeight: "600", color: C.text },
  panelRight: { color: C.dim, fontSize: 12, fontWeight: "600" },
  clearPill: { alignSelf: "flex-start", borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 8 },
  clearPillText: { color: C.goldBright, fontSize: 12, fontWeight: "600" },

  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 10 },
  rowDivider: { borderTopWidth: 1, borderTopColor: C.borderSoft },
  rowLeft: { width: 74 },
  rowTime: { color: C.text, fontSize: 14, fontWeight: "700" },
  rowPrice: { color: C.goldBright, fontSize: 12, fontWeight: "600", marginTop: 2 },
  rowDay: { color: C.dim, fontSize: 11, marginTop: 2 },
  rowMid: { flex: 1 },
  rowTitle: { color: C.text, fontSize: 15, fontWeight: "600" },
  rowSub: { color: C.dim, fontSize: 13, marginTop: 2 },
  bookmarkOff: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  bookmarkOn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  tomorrowBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12 },
  tomorrowText: { color: C.goldBright, fontSize: 14, fontWeight: "700" },

  spotHero: { height: 300, borderRadius: 18, overflow: "hidden", marginTop: 16, justifyContent: "space-between", borderWidth: 1, borderColor: C.border },
  spotTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: 20 },
  spotNav: { flexDirection: "row", gap: 8 },
  navBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(10,6,22,0.55)", alignItems: "center", justifyContent: "center" },
  spotTitle: { fontFamily: SERIF, fontSize: 30, lineHeight: 33, fontWeight: "600", color: C.text, marginTop: 8 },
  spotBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  dotOn: { width: 24, backgroundColor: C.gold },
  dotOff: { width: 8, backgroundColor: "rgba(255,255,255,0.35)" },

  sectionTitle: { fontFamily: SERIF, fontSize: 30, fontWeight: "600", color: C.text, marginTop: 34 },
  sectionTitleSmall: { fontFamily: SERIF, fontSize: 30, fontWeight: "600", color: C.text },
  sectionSub: { color: C.dim, fontSize: 14, marginTop: 6, maxWidth: 520 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  catCard: { width: "48%", backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, overflow: "hidden" },
  catCardActive: { borderColor: C.gold, backgroundColor: C.surfaceRaised },
  catPhoto: { height: 96, justifyContent: "flex-end", padding: 10 },
  catPhotoImg: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  catCadencePhoto: { color: C.goldBright, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  catIconZone: { height: 96, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", padding: 14 },
  catCadenceIcon: { color: C.dim, fontSize: 10, fontWeight: "700", letterSpacing: 1, flexShrink: 1, textAlign: "right" },
  catBody: { padding: 14 },
  catNameRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  catName: { fontFamily: SERIF, fontSize: 20, fontWeight: "600", color: C.text, flexShrink: 1 },
  catCount: { fontFamily: SERIF, fontSize: 22, fontWeight: "600", color: C.goldBright },
  catCountSub: { color: C.dim, fontSize: 11, textAlign: "right", marginTop: 2 },
  catNext: { color: C.dim, fontSize: 13, marginTop: 8 },
  catSeasonal: { color: C.goldBright, fontSize: 12, marginTop: 6 },
  allCard: { width: "48%", borderRadius: 18, overflow: "hidden", minHeight: 168 },
  allCardGrad: { flex: 1, padding: 16, justifyContent: "center" },
  allEyebrow: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 2 },
  allCount: { fontFamily: SERIF, fontSize: 36, fontWeight: "600", color: "#FFFFFF", marginTop: 6 },
  allText: { color: "#FFFFFF", fontSize: 13, marginTop: 4 },

  tierTabs: { flexDirection: "row", borderWidth: 1, borderColor: C.border, borderRadius: 999, padding: 4, marginTop: 10 },
  tierTab: { flex: 1, borderRadius: 999, alignItems: "center", paddingVertical: 8 },
  tierTabOn: { backgroundColor: C.gold },
  tierTabText: { color: C.dim, fontSize: 14, fontWeight: "600" },
  tierTabTextOn: { color: C.onAccent, fontWeight: "700" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 16 },
  priceBig: { fontFamily: SERIF, fontSize: 30, fontWeight: "600", color: C.text },
  priceLabel: { color: C.dim, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  tierBlurb: { color: C.dim, fontSize: 14, marginTop: 8 },
  perkBox: { backgroundColor: C.surfaceRaised, borderWidth: 1, borderColor: C.borderSoft, borderRadius: 12, padding: 16, marginTop: 16 },
  perkTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  perkText: { color: C.dim, fontSize: 13, marginTop: 8 },
  perkBtn: { alignSelf: "flex-start", backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 12 },
  perkBtnOff: { opacity: 0.45 },
  perkBtnText: { color: C.onAccent, fontWeight: "700", fontSize: 13 },

  tailoredSub: { color: C.dim, fontSize: 14, marginTop: 6, marginBottom: 4 },
  savedRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  emptyText: { color: C.dim, fontSize: 14, lineHeight: 20 },
  dayHead: { fontFamily: SERIF, fontSize: 20, fontWeight: "600", color: C.goldBright, marginBottom: 2 },
  footer: { color: C.dimStrong, fontSize: 12, textAlign: "center", marginTop: 34, borderTopWidth: 1, borderTopColor: C.borderSoft, paddingTop: 14 },
});
