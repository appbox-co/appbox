"use client"

import { useEffect, useMemo, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { cn, LinkButton } from "@cloudflare/kumo"
import {
  AppWindowIcon,
  ArrowsClockwiseIcon,
  CloudIcon,
  CursorClickIcon,
  GaugeIcon,
  GlobeIcon,
  HardDrivesIcon,
  LockKeyIcon,
  StackIcon,
  TerminalWindowIcon,
  type Icon
} from "@phosphor-icons/react"
import type { PlansData } from "@/components/ui/plans"
import { getPathname, Link } from "@/i18n/routing"
import type { RedditCampaignAttribution } from "@/lib/reddit-campaign-attribution"
import { directRedditOrderUrl, redditOrderUrl } from "@/lib/reddit-order-url"
import { hasAdvertisingConsent } from "@/lib/tracking-consent"
import { kumoRoutes } from "../kumo-routes"
import { QuestionBand } from "../site-apps/question-band"
import type { AppIcons, CatalogueApp } from "../site-home/catalogue"
import { HeroScene } from "../site-home/hero-scene"
import { InstallScene } from "../site-home/install-scene"
import { AppsWall, InstallCounter } from "../site-home/live-parts"
import { Fact, FeatureRow, Heading } from "../site-home/parts"
import { Plans, type OrderLinks } from "../site-home/plans"
import { ConnectScene } from "../site-home/small-scenes"
import { ClosingBand } from "../site/closing-band"

/** In the order of the messages they stand beside. */
const SPEC_ICONS = [
  HardDrivesIcon,
  GaugeIcon,
  CursorClickIcon,
  ArrowsClockwiseIcon,
  LockKeyIcon,
  GlobeIcon
]
const FEATURE_ICONS = [
  HardDrivesIcon,
  GaugeIcon,
  CursorClickIcon,
  TerminalWindowIcon,
  ArrowsClockwiseIcon,
  CloudIcon
]

const WORD_MS = 2600

/** One word of a sentence, changing every few seconds. */
function RotatingWord({ words }: { words: string[] }) {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const interval = window.setInterval(
      () => setCurrent((index) => (index + 1) % words.length),
      WORD_MS
    )
    return () => window.clearInterval(interval)
  }, [words.length])

  return (
    <span className="inline-grid align-bottom">
      {words.map((word, index) => (
        <span
          key={word}
          aria-hidden={index !== current}
          className={cn(
            "col-start-1 row-start-1 font-semibold text-kumo-brand transition-opacity duration-500",
            // Takes no room, so the sentence closes up around the word shown.
            index !== current &&
              "w-0 overflow-hidden whitespace-nowrap opacity-0"
          )}
        >
          {word}
        </span>
      ))}
    </span>
  )
}

/** Six short facts in two rows of three. */
function SixFacts({
  facts,
  icons
}: {
  facts: { title: string; text: string }[]
  icons: Icon[]
}) {
  return (
    <section className="ks-cell ks-facts ks-facts-six">
      {facts.map(({ title, text }, index) => (
        <Fact key={title} icon={icons[index] ?? CloudIcon} title={title}>
          {text}
        </Fact>
      ))}
    </section>
  )
}

/** A link such as `?faq=app_slots` opens that question and goes to it. */
function useQuestionFromLink() {
  const id = useSearchParams().get("faq")

  useEffect(() => {
    const question = document.getElementById(`faq-${id}`)
    if (!(question instanceof HTMLDetailsElement)) return
    question.open = true
    document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" })

    // Not the router: asking for the page again would count a second visit.
    const url = new URL(window.location.href)
    url.searchParams.delete("faq")
    url.hash = "faq"
    window.history.replaceState(null, "", url)
  }, [id])
}

export function RedditView({
  icons,
  wall,
  plans,
  unmetered,
  boostEnabled,
  landingId,
  attribution
}: {
  icons: AppIcons
  wall: CatalogueApp[]
  plans: PlansData
  unmetered: boolean
  boostEnabled: boolean
  landingId: string
  attribution: RedditCampaignAttribution
}) {
  const t = useTranslations("site.reddit_landing")
  const tInstall = useTranslations("site.simple_install_promo")
  const tHome = useTranslations("kumo.home")
  useQuestionFromLink()

  const locale = useLocale()
  const orderLinks = useMemo<OrderLinks>(
    () => ({
      buildUrl: (billingUrl, cycle) =>
        redditOrderUrl(billingUrl, cycle, landingId, attribution),
      prepareUrl: (url) => {
        if (!hasAdvertisingConsent()) return url
        // /reddit/order counts the click but leaves out the click id, which
        // billing needs: count it there, and go straight to billing. It is
        // called at this language's address, as redirects aren't followed.
        fetch(getPathname({ href: url, locale }), {
          redirect: "manual",
          keepalive: true
        }).catch(() => {})
        return directRedditOrderUrl(url)
      }
    }),
    [landingId, attribution, locale]
  )
  const specs = t.raw("spec_strip") as { label: string; value: string }[]
  const cards = t.raw("features_section.cards") as {
    title: string
    description: string
  }[]
  const questions = t.raw("faq_section.items") as {
    id: string
    question: string
    answer: string
  }[]

  return (
    <>
      <section className="ks-cell ks-hero">
        <div className="ks-hero-copy">
          <Heading as="h1">
            {t("hero.heading_prefix")}
            <span>{t("hero.heading_emphasis")}</span>
          </Heading>
          <p className="text-xl">
            {t("hero.subheading_prefix")}
            <RotatingWord words={t.raw("hero.flipwords") as string[]} />
            {t("hero.subheading_suffix")}
          </p>
          <p className="ks-lead text-kumo-subtle">{t("hero.description")}</p>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="#plans-section" variant="primary">
              {t("cta.primary")}
            </LinkButton>
            <LinkButton
              href={kumoRoutes.apps}
              variant="secondary"
              icon={AppWindowIcon}
            >
              {t("cta.secondary")}
            </LinkButton>
          </div>
          <InstallCounter />
        </div>
        <div className="ks-art ks-hero-art">
          <HeroScene icons={icons} />
        </div>
      </section>

      <SixFacts
        icons={SPEC_ICONS}
        facts={specs.map(({ label, value }) => ({ title: label, text: value }))}
      />

      <FeatureRow
        icon={CursorClickIcon}
        heading={
          <>
            {tInstall("headline_1")}
            <span>{tInstall("headline_2")}</span>
          </>
        }
        text={tInstall("description")}
        scene={<InstallScene icons={icons} />}
      />

      <section className="ks-cell ks-plans" id="plans-section">
        <div className="px-6 text-center">
          <Heading>{t("plans.heading")}</Heading>
          <p className="ks-sub text-kumo-subtle">{t("plans.description")}</p>
        </div>
        <Plans
          plans={plans}
          boostEnabled={boostEnabled}
          showTraffic={!unmetered}
          orderLinks={orderLinks}
        />
      </section>

      <section className="ks-cell ks-intro" id="features">
        <Heading>
          {t("features_section.headline_1")}
          <span>{t("features_section.headline_2")}</span>
        </Heading>
        <p className="ks-sub text-kumo-subtle">
          {t("features_section.description")}
        </p>
      </section>
      <SixFacts
        icons={FEATURE_ICONS}
        facts={cards.map(({ title, description }) => ({
          title,
          text: description
        }))}
      />

      <section className="ks-cell ks-apps">
        <Heading>
          {t("apps_section.headline_1")}
          <span>{t("apps_section.headline_2")}</span>
        </Heading>
        <p className="ks-sub text-kumo-subtle">
          {t("apps_section.description")}
        </p>
        <AppsWall apps={wall} />
      </section>

      <FeatureRow
        icon={StackIcon}
        heading={
          <>
            {t("connections_section.headline_1")}
            <span>{t("connections_section.headline_2")}</span>
          </>
        }
        text={t("connections_section.description")}
        flip
        scene={<ConnectScene icons={icons} />}
      />

      <QuestionBand
        id="faq"
        title={t("faq_section.title")}
        intro={t("faq_section.description")}
        items={questions.map(({ id, question, answer }) => ({
          id: `faq-${id}`,
          question,
          answer
        }))}
      />

      <ClosingBand
        icons={icons}
        heading={tHome("closingHeading")}
        text={unmetered ? tHome("closingTextUnmetered") : tHome("closingText")}
        actions={
          <>
            <a className="ks-btn-white" href="#plans-section">
              {t("cta.primary")}
            </a>
            <Link className="ks-btn-clear" href={kumoRoutes.apps}>
              {t("cta.secondary")}
            </Link>
          </>
        }
      />
    </>
  )
}
