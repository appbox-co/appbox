import Script from "next/script"

/** For <head>: the cookie banner, and the ad tags it holds back until consent. */
export function ConsentTags() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-before-interactive-script-outside-document -- only the root layouts render this */}
      <Script
        type="text/javascript"
        src="https://embeds.iubenda.com/widgets/03e26262-624c-4f5b-8687-f85ec29afd9f.js"
        strategy="beforeInteractive"
        id="iubenda-cookie-solution"
      />
      <Script
        type="text/plain"
        className="_iub_cs_activate"
        data-iub-purposes="5"
        strategy="afterInteractive"
        id="bing-analytics"
      >
        {`
          (function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:"97191021", enableAutoSpaTracking: true};o.q=w[u],w[u]=new UET(o),w[u].push("pageLoad")},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,"script","//bat.bing.com/bat.js","uetq");
        `}
      </Script>
      <Script
        type="text/plain"
        className="_iub_cs_activate-inline"
        data-iub-purposes="5"
        strategy="afterInteractive"
        id="reddit-consent-bridge"
      >
        {`
          window.__appboxRedditAdvertisingConsentGranted = true;
          if (typeof window.appboxAllowRedditTracking === 'function') {
            window.appboxAllowRedditTracking();
          }
        `}
      </Script>
    </>
  )
}

/** For <body>: Google's tag, with every kind of storage denied until consent. */
export function GoogleTag() {
  return (
    <>
      {/* next.config.mjs rewrites /b5tg to Google's loader for the tag ID
          configured below; keep the two IDs the same. */}
      <Script src="/b5tg" strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('consent', 'default', {
            analytics_storage: 'denied',
            ad_storage: 'denied',
            functionality_storage: 'granted',
            personalization_storage: 'denied',
            security_storage: 'granted',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            wait_for_update: 500
          });
          gtag('js', new Date());
          gtag('config', 'GT-T53F3CT6');
        `}
      </Script>
    </>
  )
}
