"use client"

import { Suspense, useEffect } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import posthog from "posthog-js"
import {
  attachAttributionToBillingLinks,
  ATTRIBUTION_PARAM_NAMES,
  persistAttributionParams
} from "@/lib/marketing-attribution"
import { captureBeginCheckoutEvent } from "@/lib/posthog"
import {
  allowRedditTracking,
  allowRedditTrackingWithoutPreference,
  trackRedditPageVisit
} from "@/lib/reddit-pixel"
import {
  allowMeasurementTracking,
  allowMeasurementTrackingWithoutPreference,
  allowsStatisticalAnalytics,
  hasAdvertisingConsent,
  hasMeasurementConsent
} from "@/lib/tracking-consent"

const POSTHOG_PROXY_HOST = "piggy.appbox.co"

type WindowWithTrackingBridge = Window & {
  __appboxRedditAdvertisingConsentGranted?: boolean
  appboxAllowRedditTracking?: () => void
}

function unregisterAttributionParams() {
  for (const name of ATTRIBUTION_PARAM_NAMES) {
    posthog.unregister(name)
  }
}

function syncPostHogAttribution(search = "") {
  if (hasAdvertisingConsent()) {
    posthog.register(
      persistAttributionParams(search, {
        allowStorage: true
      })
    )
    return
  }

  persistAttributionParams(search, {
    allowStorage: false
  })
  unregisterAttributionParams()
}

function referringDomain() {
  if (!document.referrer) return "$direct"

  try {
    return new URL(document.referrer).hostname
  } catch {
    return ""
  }
}

function pageviewUrl(includeQuery: boolean) {
  const url = new URL(window.location.href)
  if (!includeQuery) {
    url.search = ""
  }

  return url.toString()
}

function clearLegacyPostHogOptOutIfAllowed() {
  if (!allowsStatisticalAnalytics()) return

  try {
    if (posthog.has_opted_out_capturing()) {
      posthog.clear_opt_in_out_capturing()
    }
  } catch {
    // Historical consent state should not block aggregate pageview analytics.
  }
}

function syncPostHogSessionRecording() {
  try {
    if (hasMeasurementConsent()) {
      posthog.startSessionRecording()
      return
    }

    posthog.stopSessionRecording()
  } catch {
    // Replay consent sync should never block analytics or navigation.
  }
}

let postHogInitialized = false

// Runs once per page load. The provider and the pageview tracker both call it:
// the tracker sits in its own Suspense boundary, so its effects can run before
// the provider's, and the first pageview must never be captured before init.
function initPostHog() {
  if (postHogInitialized) return

  posthog.init("phc_et9aGikely5Rh6zc3qA5tFyCAZNyX2CD4kGSalefCQJ", {
    api_host: `https://${POSTHOG_PROXY_HOST}`,
    ui_host: "https://eu.posthog.com", // EU region UI host
    capture_pageview: false, // We'll capture pageviews manually
    capture_pageleave: false,
    autocapture: false,
    persistence: "memory",
    save_campaign_params: false,
    save_referrer: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    advanced_disable_feature_flags: true,
    person_profiles: "identified_only"
  })
  // Set only after init succeeds, so a failed init is retried by the next call.
  postHogInitialized = true

  clearLegacyPostHogOptOutIfAllowed()
  syncPostHogAttribution()
  syncPostHogSessionRecording()
  allowRedditTrackingIfConsentBridgeRan()
}

// The iubenda consent bridge in the root layout sets this flag when it runs
// before the provider has installed window.appboxAllowRedditTracking.
function allowRedditTrackingIfConsentBridgeRan() {
  if (
    (window as WindowWithTrackingBridge).__appboxRedditAdvertisingConsentGranted
  ) {
    allowRedditTracking()
  }
}

// useSearchParams() makes Next.js render the nearest Suspense boundary on the
// client only, so this lives in its own boundary to keep pages prerenderable.
function PostHogPageviewTracker() {
  const pathname = usePathname()
  // A string, because Next.js makes a new object when only the hash changes.
  const query = useSearchParams().toString()

  useEffect(() => {
    if (pathname) {
      initPostHog()

      const includeAdvertisingAttribution = hasAdvertisingConsent()
      const attributionParams = includeAdvertisingAttribution
        ? persistAttributionParams(query, {
            allowStorage: true
          })
        : persistAttributionParams(query, {
            allowStorage: false
          })

      syncPostHogAttribution(query)
      syncPostHogSessionRecording()
      trackRedditPageVisit()

      if (!allowsStatisticalAnalytics()) {
        return
      }

      clearLegacyPostHogOptOutIfAllowed()

      // Track pageviews
      posthog.capture("$pageview", {
        $current_url: pageviewUrl(includeAdvertisingAttribution),
        $host: window.location.host,
        $pathname: pathname,
        $referrer: document.referrer,
        $referring_domain: referringDomain(),
        appbox_analytics_mode: hasMeasurementConsent()
          ? "consented"
          : "statistical",
        ...(includeAdvertisingAttribution ? attributionParams : {})
      })
    }
  }, [pathname, query])

  return null
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initPostHog()

    const trackingWindow = window as WindowWithTrackingBridge
    trackingWindow.appboxAllowRedditTracking = allowRedditTracking
    allowRedditTrackingIfConsentBridgeRan()

    const handleConsentGiven = () => {
      allowMeasurementTracking()
      clearLegacyPostHogOptOutIfAllowed()
      syncPostHogAttribution()
      syncPostHogSessionRecording()
      allowRedditTracking()
    }
    const handleMeasurementConsentGiven = () => {
      allowMeasurementTracking()
      clearLegacyPostHogOptOutIfAllowed()
      syncPostHogAttribution()
      syncPostHogSessionRecording()
    }
    const handlePreferenceNotNeeded = () => {
      allowMeasurementTrackingWithoutPreference()
      clearLegacyPostHogOptOutIfAllowed()
      syncPostHogAttribution()
      syncPostHogSessionRecording()
      allowRedditTrackingWithoutPreference()
    }
    const handleConsentRejected = () => {
      syncPostHogAttribution()
      syncPostHogSessionRecording()
    }

    window.addEventListener("iubenda_consent_given", handleConsentGiven)
    window.addEventListener(
      "iubenda_consent_given_purpose_4",
      handleMeasurementConsentGiven
    )
    window.addEventListener(
      "iubenda_consent_given_purpose_5",
      allowRedditTracking
    )
    window.addEventListener(
      "iubenda_preference_not_needed",
      handlePreferenceNotNeeded
    )
    window.addEventListener("iubenda_consent_rejected", handleConsentRejected)

    const consentPoll = window.setInterval(() => {
      syncPostHogAttribution()
      syncPostHogSessionRecording()
    }, 1000)
    const redditPixelPoll = window.setInterval(trackRedditPageVisit, 1000)
    window.setTimeout(() => window.clearInterval(consentPoll), 30000)
    window.setTimeout(() => window.clearInterval(redditPixelPoll), 30000)

    return () => {
      window.removeEventListener("iubenda_consent_given", handleConsentGiven)
      window.removeEventListener(
        "iubenda_consent_given_purpose_4",
        handleMeasurementConsentGiven
      )
      window.removeEventListener(
        "iubenda_consent_given_purpose_5",
        allowRedditTracking
      )
      window.removeEventListener(
        "iubenda_preference_not_needed",
        handlePreferenceNotNeeded
      )
      window.removeEventListener(
        "iubenda_consent_rejected",
        handleConsentRejected
      )
      window.clearInterval(consentPoll)
      window.clearInterval(redditPixelPoll)
      if (trackingWindow.appboxAllowRedditTracking === allowRedditTracking) {
        delete trackingWindow.appboxAllowRedditTracking
      }
    }
  }, [])

  useEffect(() => {
    return attachAttributionToBillingLinks(
      captureBeginCheckoutEvent,
      hasAdvertisingConsent
    )
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <PostHogPageviewTracker />
      </Suspense>
      {children}
    </>
  )
}
