import { DEFAULT_SETTINGS } from "@ast/shared";
import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Seed data (docs/DEV_SPEC.md §12). Idempotent: fixed ids + upserts, so it is
 * safe to run repeatedly. Extended as phases add features.
 */

const DAY = 24 * 60 * 60 * 1000;
const LEGAL = "[TO BE APPROVED BY LEGAL]";

// Fixed ids keep the seed idempotent and make fixtures easy to reference in tests.
export const SEED_IDS = {
  admin: "00000000-0000-4000-8000-000000000001",
  manager: "00000000-0000-4000-8000-000000000002",
  recruiterLite: "00000000-0000-4000-8000-000000000003",
  recruiter2: "00000000-0000-4000-8000-000000000004",
  recruiter3: "00000000-0000-4000-8000-000000000005",
  template: "00000000-0000-4000-8000-000000000101",
  plan: "00000000-0000-4000-8000-000000000201",
  sliceA: "00000000-0000-4000-8000-000000000301",
  sliceB: "00000000-0000-4000-8000-000000000302",
  sliceC: "00000000-0000-4000-8000-000000000303",
  kb: (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, "0")}`,
  campaign: (n: number) => `00000000-0000-4000-8000-0000000005${String(n).padStart(2, "0")}`,
  candidate: (n: number) => `00000000-0000-4000-8000-0000000006${String(n).padStart(2, "0")}`,
  outreach: (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, "0")}`,
  application: "00000000-0000-4000-8000-000000000801",
} as const;

export async function seed(prisma: PrismaClient, opts: { domain?: string; now?: Date } = {}) {
  const domain = opts.domain ?? "example.com";
  const now = opts.now ?? new Date();
  const at = (days: number) => new Date(now.getTime() + days * DAY);

  // --- Settings (§10)
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const json = value as Prisma.InputJsonValue;
    await prisma.setting.upsert({ where: { key }, create: { key, value: json }, update: {} });
  }

  // --- Users: 1 admin, 1 manager, 3 recruiters (one with a Lite seat)
  const users = [
    { id: SEED_IDS.admin, email: `admin@${domain}`, name: "Avery Admin", role: "admin" as const },
    {
      id: SEED_IDS.manager,
      email: `manager@${domain}`,
      name: "Morgan Manager",
      role: "manager" as const,
    },
    {
      id: SEED_IDS.recruiterLite,
      email: `riley@${domain}`,
      name: "Riley Recruiter",
      role: "recruiter" as const,
      hasLiteSeat: true,
    },
    {
      id: SEED_IDS.recruiter2,
      email: `sam@${domain}`,
      name: "Sam Recruiter",
      role: "recruiter" as const,
    },
    {
      id: SEED_IDS.recruiter3,
      email: `jordan@${domain}`,
      name: "Jordan Recruiter",
      role: "recruiter" as const,
    },
  ];
  for (const u of users) {
    await prisma.user.upsert({ where: { id: u.id }, create: u, update: {} });
  }

  // --- 1 approved message template
  await prisma.messageTemplate.upsert({
    where: { id: SEED_IDS.template },
    update: {},
    create: {
      id: SEED_IDS.template,
      name: "Campus / OPT — first touch",
      category: "first_message",
      guidance:
        "Warm, concise, specific. Mention one concrete detail from the profile. Explain the training-to-placement program in one sentence. End with a low-pressure question. Never mention fees, guarantees, visa sponsorship promises or salary figures.",
      status: "approved",
      createdBy: SEED_IDS.manager,
      approvedBy: SEED_IDS.manager,
      approvedAt: now,
    },
  });

  // --- 6 approved KB articles, including sensitive fees / contract / visa / placement
  const kb = [
    {
      q: "What does the training cover?",
      a: "The program covers full-stack development, cloud fundamentals and interview preparation, led by working engineers.",
      c: "training",
      s: false,
    },
    {
      q: "How do I apply?",
      a: "Answer a few short questions here and upload your resume. A recruiter will contact you within one business hour.",
      c: "process",
      s: false,
    },
    { q: "Are there any fees?", a: `${LEGAL} Placeholder answer about fees.`, c: "fees", s: true },
    {
      q: "What is in the contract?",
      a: `${LEGAL} Placeholder answer about the contract.`,
      c: "contract",
      s: true,
    },
    {
      q: "Do you sponsor visas?",
      a: `${LEGAL} Placeholder answer about visa sponsorship.`,
      c: "visa",
      s: true,
    },
    {
      q: "Do you guarantee placement?",
      a: `${LEGAL} Placeholder answer about placement.`,
      c: "placement",
      s: true,
    },
  ];
  // TODO(open-item-3): sensitive answers are placeholders until legal approves real text.
  for (const [i, k] of kb.entries()) {
    const id = SEED_IDS.kb(i + 1);
    await prisma.kbArticle.upsert({
      where: { id },
      update: {},
      create: {
        id,
        question: k.q,
        answer: k.a,
        category: k.c,
        sensitive: k.s,
        status: "approved",
        createdBy: SEED_IDS.manager,
        approvedBy: SEED_IDS.manager,
        approvedAt: now,
      },
    });
  }

  // --- Sample plan "Java Full Stack Developer · Dallas" with terms and slices
  const plan = await prisma.searchPlan.upsert({
    where: { id: SEED_IDS.plan },
    update: {},
    create: {
      id: SEED_IDS.plan,
      ownerId: SEED_IDS.recruiterLite,
      mode: "experienced",
      jdText:
        "Senior Java Full Stack Developer — Dallas, TX (Hybrid)\n7+ years Java, Spring Boot, React or Angular, AWS.",
      name: "Java Full Stack Developer · Dallas",
      location: "Dallas, TX",
      experience: "7-10 years",
    },
  });
  await prisma.termLibrary.upsert({
    where: { planId: plan.id },
    update: {},
    create: {
      planId: plan.id,
      terms: {
        mustHave: [
          { term: "Java", synonyms: ["J2EE"] },
          { term: "Spring Boot", synonyms: ["SpringBoot"] },
        ],
        niceToHave: [
          { term: "React", synonyms: ["Angular"] },
          { term: "AWS", synonyms: [] },
        ],
        relatedTitles: [{ term: "Java Developer", synonyms: ["Java Full Stack"] }],
        seniority: [{ term: "Senior", synonyms: [] }],
        targetCompanyGroups: [],
        certifications: [],
        exclude: [
          { term: "recruiter", synonyms: [] },
          { term: "intern", synonyms: [] },
        ],
      },
    },
  });
  const slices = [
    {
      id: SEED_IDS.sliceA,
      label: "Dallas · Java Developer",
      dimensions: { location: "Dallas", titleGroup: "Java Developer" },
    },
    {
      id: SEED_IDS.sliceB,
      label: "Austin · Java Developer",
      dimensions: { location: "Austin", titleGroup: "Java Developer" },
    },
    {
      id: SEED_IDS.sliceC,
      label: "Dallas · Full Stack Engineer",
      dimensions: { location: "Dallas", titleGroup: "Full Stack Engineer" },
    },
  ];
  for (const s of slices) {
    await prisma.slice.upsert({
      where: { id: s.id },
      update: {},
      create: {
        ...s,
        planId: plan.id,
        savedSearchName: `${plan.name} / ${s.label} / unrated`,
      },
    });
  }

  // --- 1 campaign per channel. Only handshake + community are live in the pilot (§1).
  const campaigns = [
    {
      slug: "handshake-campus",
      channel: "handshake" as const,
      label: "Handshake — campus / OPT",
      active: true,
    },
    {
      slug: "wechat-community",
      channel: "community" as const,
      label: "WeChat groups",
      active: true,
    },
    {
      slug: "indeed-followup",
      channel: "indeed_followup" as const,
      label: "Indeed applicant follow-up",
      active: false,
    },
    { slug: "referral", channel: "referral" as const, label: "Referrals", active: false },
    { slug: "other", channel: "other" as const, label: "Other", active: false },
  ];
  const pool = [SEED_IDS.recruiterLite, SEED_IDS.recruiter2, SEED_IDS.recruiter3];
  for (const [i, c] of campaigns.entries()) {
    await prisma.campaign.upsert({
      where: { slug: c.slug },
      update: {},
      create: { id: SEED_IDS.campaign(i + 1), ...c, recruiterPool: pool },
    });
  }

  // --- Candidates + records that trigger Today reasons (consumed by the nightly job in Phase 7)
  const candidates = [
    {
      n: 1,
      fullName: "Alex Chen",
      linkedinUrl: "linkedin.com/in/alex-chen-dev",
      source: "outreach" as const,
    },
    {
      n: 2,
      fullName: "Priya Patel",
      linkedinUrl: "linkedin.com/in/priya-patel",
      source: "outreach" as const,
    },
    {
      n: 3,
      fullName: "Diego Ramos",
      linkedinUrl: "linkedin.com/in/diego-ramos",
      source: "outreach" as const,
    },
    { n: 4, fullName: "Mei Lin", email: "mei.lin@example.org", source: "apply_page" as const },
    { n: 5, fullName: "Tom Becker", email: "tom.becker@example.org", source: "referral" as const },
  ];
  for (const c of candidates) {
    const { n, ...data } = c;
    await prisma.candidate.upsert({
      where: { id: SEED_IDS.candidate(n) },
      update: {},
      create: { id: SEED_IDS.candidate(n), ...data },
    });
  }

  const outreach = [
    // follow_up_due: InMail sent 7 days ago, still contacted
    {
      n: 1,
      candidate: 1,
      recruiter: SEED_IDS.recruiterLite,
      channel: "inmail" as const,
      status: "contacted" as const,
      contactedDaysAgo: 7,
      next: 0,
    },
    // reengage: no_response, contacted 91 days ago
    {
      n: 2,
      candidate: 2,
      recruiter: SEED_IDS.recruiter2,
      channel: "connection_request" as const,
      status: "no_response" as const,
      contactedDaysAgo: 91,
      next: null,
    },
    // protection_expired: contacted 45 days ago (protection 30 d), owner idle
    {
      n: 3,
      candidate: 3,
      recruiter: SEED_IDS.recruiter3,
      channel: "connection_request" as const,
      status: "contacted" as const,
      contactedDaysAgo: 45,
      next: null,
    },
  ];
  for (const o of outreach) {
    const contactedAt = at(-o.contactedDaysAgo);
    const id = SEED_IDS.outreach(o.n);
    await prisma.outreachRecord.upsert({
      where: { id },
      update: {},
      create: {
        id,
        candidateId: SEED_IDS.candidate(o.candidate),
        recruiterId: o.recruiter,
        planId: plan.id,
        sliceId: SEED_IDS.sliceA,
        channel: o.channel,
        status: o.status,
        matchLevel: "medium",
        messageText: "Hi — your Spring Boot work caught my eye. Open to a quick chat?",
        contactedAt,
        followUpStep: 0,
        nextFollowUpAt: o.next === null ? null : at(o.next),
        protectionUntil: new Date(contactedAt.getTime() + DEFAULT_SETTINGS.protectionDays * DAY),
      },
    });
  }

  // new_application: an apply-page application with no first contact yet
  await prisma.application.upsert({
    where: { id: SEED_IDS.application },
    update: {},
    create: {
      id: SEED_IDS.application,
      candidateId: SEED_IDS.candidate(4),
      campaignId: SEED_IDS.campaign(1),
      prescreen: {
        workAuth: "F-1 OPT",
        optEndDate: "2027-06-30",
        major: "Computer Science",
        gradDate: "2026-05",
        relocate: true,
      },
      assignedRecruiterId: SEED_IDS.recruiter2,
    },
  });

  // TODO(phase-9): 5 inbox fixture resumes (one without an email) are added with resume parsing.
}
