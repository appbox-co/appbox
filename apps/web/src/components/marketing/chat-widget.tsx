import Script from "next/script"

/** The support chat, on the home page. */
export function ChatWidget() {
  return (
    <Script
      id="chatwoot-widget"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          (function(d,t) {
            var BASE_URL="https://chatwoot.appbox.co";
            var g=d.createElement(t),s=d.getElementsByTagName(t)[0];
            g.src=BASE_URL+"/packs/js/sdk.js";
            g.defer = true;
            g.async = true;
            s.parentNode.insertBefore(g,s);
            g.onload=function(){
              window.chatwootSDK.run({
                websiteToken: 'A8Ddn77aZ43frViEkFT8trZg',
                baseUrl: BASE_URL
              })
            }
          })(document,"script");
        `
      }}
    />
  )
}
