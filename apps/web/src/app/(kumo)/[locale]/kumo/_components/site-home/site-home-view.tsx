"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Badge, Link as KumoLink, LinkButton } from "@cloudflare/kumo"
import {
  AppWindowIcon,
  ArrowRightIcon,
  GlobeIcon,
  HardDrivesIcon,
  LightningIcon,
  RocketIcon,
  TerminalWindowIcon,
  type Icon
} from "@phosphor-icons/react"
import type { PlansData } from "@/components/ui/plans"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { QuestionBand, type BandQuestion } from "../site-apps/question-band"
import { ClosingBand } from "../site/closing-band"
import { BoostScene } from "./boost-scene"
import type {
  AppIcons,
  CatalogueApp,
  CategoryCount,
  PlanFacts
} from "./catalogue"
import { HeroScene } from "./hero-scene"
import { InstallScene } from "./install-scene"
import { AppsWall, InstallCounter } from "./live-parts"
import { Plans } from "./plans"
import { ServersScene } from "./servers-scene"
import { AssistantScene, ConnectScene, HardwareScene } from "./small-scenes"

export interface SiteHomeViewProps {
  icons: AppIcons
  appCount: number
  wall: CatalogueApp[]
  categories: CategoryCount[]
  facts: PlanFacts | null
  plans: PlansData
  unmetered: boolean
  boostEnabled: boolean
  affiliateId?: string
  faq: { title: string; intro: string; items: BandQuestion[] }
}

/** The second line of a two-tone heading, in the quieter text colour. */
const quiet = (chunks: ReactNode) => <span>{chunks}</span>

/** Two-tone heading: one message, its second line marked with `quiet`. */
function Heading({
  children,
  as: Tag = "h2"
}: {
  children: ReactNode
  as?: "h1" | "h2"
}) {
  return <Tag className={Tag === "h1" ? "ks-h1" : "ks-h2"}>{children}</Tag>
}

function FeatureIcon({ icon: IconComponent }: { icon: Icon }) {
  return (
    <IconComponent size={22} className="text-kumo-brand" aria-hidden="true" />
  )
}

function Fact({
  icon,
  title,
  children
}: {
  icon: Icon
  title: string
  children: ReactNode
}) {
  return (
    <div className="ks-fact">
      <FeatureIcon icon={icon} />
      <h3>{title}</h3>
      <p className="text-kumo-subtle">{children}</p>
    </div>
  )
}

function FeatureRow({
  id,
  icon,
  heading,
  text,
  more,
  points,
  flip = false,
  scene
}: {
  id?: string
  icon: Icon
  heading: ReactNode
  text: string
  more: { label: string; href: string }
  points?: { title: string; text: string }[]
  flip?: boolean
  scene: ReactNode
}) {
  return (
    <section id={id} className={`ks-cell ks-row${flip ? " ks-flip" : ""}`}>
      <div className="ks-copy">
        <FeatureIcon icon={icon} />
        <Heading>{heading}</Heading>
        <p className="ks-p text-kumo-subtle">{text}</p>
        {points && (
          <dl className="ks-points">
            {points.map((point) => (
              <div key={point.title}>
                <dt className="font-medium">{point.title}</dt>
                <dd className="mt-0.5 text-kumo-subtle">{point.text}</dd>
              </div>
            ))}
          </dl>
        )}
        <KumoLink href={more.href} className="mt-1">
          {more.label}
          <ArrowRightIcon size={14} aria-hidden="true" />
        </KumoLink>
      </div>
      <div className="ks-art">{scene}</div>
    </section>
  )
}

function Tile({
  title,
  text,
  scene
}: {
  title: string
  text: string
  scene: ReactNode
}) {
  return (
    <div className="ks-tile">
      <div className="ks-art">{scene}</div>
      <div className="ks-tile-text">
        <h3>{title}</h3>
        <p className="text-kumo-subtle">{text}</p>
      </div>
    </div>
  )
}

export function SiteHomeView({
  icons,
  appCount,
  wall,
  categories,
  facts,
  plans,
  unmetered,
  boostEnabled,
  affiliateId,
  faq
}: SiteHomeViewProps) {
  const t = useTranslations("kumo.home")
  const ticker = [
    { icon: AppWindowIcon, text: t("tickerApps", { count: appCount }) },
    ...(boostEnabled ? [{ icon: LightningIcon, text: t("tickerBoost") }] : []),
    ...(unmetered ? [{ icon: GlobeIcon, text: t("tickerUnmetered") }] : []),
    { icon: HardDrivesIcon, text: t("hardwareTitle") },
    { icon: TerminalWindowIcon, text: t("tickerVps") },
    { icon: GlobeIcon, text: t("tickerDomain") }
  ]

  return (
    <>
      <section className="ks-cell ks-hero">
        <div className="ks-hero-copy">
          <Link
            href={kumoRoutes.blog}
            className="flex w-fit max-w-full items-center gap-2 rounded-full bg-kumo-base py-1 ps-1 pe-3 text-kumo-default shadow-xs ring ring-kumo-line hover:bg-kumo-tint"
          >
            <Badge variant="blue">{t("newBadge")}</Badge>
            <span className="truncate">{t("launchWeek")}</span>
            <ArrowRightIcon size={14} aria-hidden="true" />
          </Link>
          <Heading as="h1">{t.rich("heroHeading", { quiet })}</Heading>
          <p className="ks-lead text-kumo-subtle">
            {t("heroLead", { count: appCount })}
          </p>
          <div className="flex flex-wrap gap-2">
            <LinkButton
              href={kumoRoutes.apps}
              variant="primary"
              icon={AppWindowIcon}
            >
              {t("browseApps")}
            </LinkButton>
            <LinkButton href="#plans-section" variant="secondary">
              {t("seePlans")}
            </LinkButton>
          </div>
          <InstallCounter />
        </div>
        <div className="ks-art ks-hero-art">
          <HeroScene icons={icons} />
        </div>
      </section>

      <section className="ks-cell ks-facts">
        <Fact
          icon={AppWindowIcon}
          title={t("appsFactTitle", { count: appCount })}
        >
          {t("appsFactText")}
        </Fact>
        <Fact icon={HardDrivesIcon} title={t("ownAppboxTitle")}>
          {facts
            ? t("plansRange", {
                minStorage: facts.minStorage,
                maxStorage: facts.maxStorage,
                minSlots: facts.minSlots,
                maxSlots: facts.maxSlots
              })
            : t("plansRangeUnknown")}
        </Fact>
        <Fact icon={GlobeIcon} title={t("hardwareTitle")}>
          {facts
            ? t("hardwareTextSpeed", { speed: facts.maxSpeed })
            : t("hardwareText")}
        </Fact>
      </section>

      <section className="ks-cell ks-intro" id="features">
        <Heading>{t.rich("whyHeading", { quiet })}</Heading>
      </section>

      <FeatureRow
        icon={RocketIcon}
        heading={t.rich("installHeading", { quiet })}
        text={t("installText")}
        more={{ label: t("installLink"), href: kumoRoutes.apps }}
        scene={<InstallScene icons={icons} />}
      />
      <FeatureRow
        icon={LightningIcon}
        heading={t.rich("boostHeading", { quiet })}
        text={t("boostText")}
        more={{
          label: t("boostLink"),
          href: kumoRoutes.doc("platform/app-boost")
        }}
        flip
        scene={<BoostScene />}
      />
      <FeatureRow
        id="servers"
        icon={TerminalWindowIcon}
        heading={t.rich("serversHeading", { quiet })}
        text={t("serversText")}
        points={[
          {
            title: t("distrosTitle"),
            text: t("distrosText")
          },
          {
            title: "Windows 11 Pro",
            text: t("windowsText")
          }
        ]}
        more={{ label: t("serversLink"), href: kumoRoutes.blog }}
        scene={<ServersScene icons={icons} />}
      />

      <section className="ks-cell ks-bento">
        <Tile
          title={t("connectedTitle")}
          text={t("connectedText")}
          scene={<ConnectScene icons={icons} />}
        />
        <Tile
          title={t("assistantTitle")}
          text={t("assistantText")}
          scene={<AssistantScene icons={icons} />}
        />
        <Tile
          title={t("sovereignTitle")}
          text={t("sovereignText")}
          scene={<HardwareScene maxSpeed={facts?.maxSpeed} />}
        />
      </section>

      <section className="ks-cell ks-apps" id="apps">
        <Heading>{t.rich("appsHeading", { count: appCount, quiet })}</Heading>
        <p className="ks-sub text-kumo-subtle">{t("appsText")}</p>
        <AppsWall apps={wall} />
        {categories.length > 0 && (
          <div className="ks-cats">
            {categories.map((category) => (
              <Link
                key={category.name}
                href={`${kumoRoutes.apps}?category=${encodeURIComponent(category.name)}`}
              >
                <Badge variant="secondary">
                  {category.name}{" "}
                  <span className="text-kumo-subtle tabular-nums">
                    {category.count}
                  </span>
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="ks-cell ks-plans" id="plans-section">
        <div className="px-6 text-center">
          <Heading>
            {t.rich(unmetered ? "plansHeadingUnmetered" : "plansHeading", {
              quiet
            })}
          </Heading>
          <p className="ks-sub text-kumo-subtle">
            {boostEnabled ? t("pricesNoteBoost") : t("pricesNote")}
          </p>
        </div>
        <Plans
          plans={plans}
          affiliateId={affiliateId}
          boostEnabled={boostEnabled}
          showTraffic={!unmetered}
        />
      </section>

      <QuestionBand id="faq" {...faq} />

      <ClosingBand
        icons={icons}
        heading={t("closingHeading")}
        text={unmetered ? t("closingTextUnmetered") : t("closingText")}
        actions={
          <>
            <a className="ks-btn-white" href="#plans-section">
              {t("seePlans")}
            </a>
            <Link className="ks-btn-clear" href={kumoRoutes.apps}>
              {t("browseApps")}
            </Link>
          </>
        }
        ticker={ticker}
      />
    </>
  )
}
