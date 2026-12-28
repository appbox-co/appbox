/** The home page's questions, as keys of `site.faq.questions` in the locale files. */
const questions = [
  "payment_methods",
  "deployment_time",
  "server_location",
  "root_access",
  "docker",
  "security",
  "data_access",
  "additional_software",
  "fuse_rclone",
  "refund_policy",
  "custom_domain",
  "upgrade_after_purchase",
  "app_slots",
  "resource_multipliers",
  "app_freeze",
  "excluded_app_categories",
  "vps"
] as const

interface FaqGates {
  showResourceMultipliers?: boolean
  showVps?: boolean
}

/** The questions to show, without those about a feature that hasn't launched. */
export function faqQuestions({
  showResourceMultipliers = true,
  showVps = true
}: FaqGates) {
  return questions.filter(
    (question) =>
      (question !== "resource_multipliers" || showResourceMultipliers) &&
      (question !== "vps" || showVps)
  )
}
