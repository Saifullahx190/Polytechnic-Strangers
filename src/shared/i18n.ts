export type UiLanguage = 'en' | 'bn';

export interface UiStrings {
  // Top bar
  onlineNow: string;
  onlineShort: string;
  connecting: string;
  // Landing hero
  heroTagline: string;
  heroSubtitle: string;
  campusPulseTitle: string;
  activeNowLabel: string;
  allCampuses: string;
  activeCountSuffix: string;
  syncing: string;
  yourFriends: string;
  savedChats: string;
  // Vibe Ticker
  vibeTickerLabel: string;
  dropVibeBtn: string;
  vibePlaceholder: string;
  vibePostBtn: string;
  vibeEmpty: string;
  vibeExpiresHint: string;
  // Blueprint Preferences Card
  sessionBlueprint: string;
  sessionBlueprintSub: string;
  matchMode: string;
  anyPolytechnic: string;
  sameDepartment: string;
  sameInstitute: string;
  department: string;
  shift: string;
  optional: string;
  interests: string;
  pickUpTo5: string;
  agreePrefix: string;
  communityRules: string;
  agreeSuffix: string;
  startChatting: string;
  // Footer
  privacyZeroHistory: string;
  needHelp: string;
  // Matching screen
  lookingForStranger: string;
  searchingLabel: string;
  activeFilters: string;
  cancel: string;
  // Chat Room
  stranger: string;
  friend: string;
  disconnected: string;
  connectedNotice: string;
  matchedContext: string;
  next: string;
  really: string;
  revealCampusInfo: string;
  revealSent: string;
  acceptReveal: string;
  addFriend: string;
  icebreaker: string;
  miniGames: string;
  arcadeGames: string;
  sketchpad: string;
  stamps: string;
  typeMessage: string;
  reconnectingPlaceholder: string;
  chatEndedPlaceholder: string;
  send: string;
  strangerTyping: string;
  findNextStranger: string;
  home: string;
  newMessagePill: string;
  // Chemistry & Sketchpad
  chemistryLabel: string;
  chemistryLockedHint: string;
  sketchpadTitle: string;
  sketchpadSubtitle: string;
  clearBoard: string;
  // Seen receipts & Auto-Blur Shield
  seenLabel: string;
  blurShieldNotice: string;
  tapToView: string;
  reportShort: string;
  // Leaderboard, Study/Adda Mode, Story Card & Speed Sprint
  leaderboardTitle: string;
  leaderboardEmpty: string;
  chatModeLabel: string;
  addaModeTitle: string;
  addaModeSub: string;
  studyModeTitle: string;
  studyModeSub: string;
  storyCardAction: string;
  speedSprint: string;
  poweredBy: string;
  // Daily Poll, Truth or Dare & Vibe Check (3Q)
  dailyPollTitle: string;
  dailyPollVotes: string;
  dailyPollTapHint: string;
  dailyPollVotedHint: string;
  truthOrDare: string;
  vibeCheckShort: string;
  // Night Owl Lab, Smart Campus Invite & Safety Transparency
  nightOwlBadge: string;
  nightOwlStatus: string;
  lofiRainLabel: string;
  lofiRainOn: string;
  inviteCampus: string;
  inviteCopied: string;
  inviteShared: string;
  inviteWelcomePrefix: string;
  inviteWelcomeSuffix: string;
  safetyTransparencyBtn: string;
  transparencyTitle: string;
  transparencyLiveSub: string;
  transparencyBlockedLabel: string;
  transparencySinceStart: string;
  transparencyShieldsLabel: string;
  transparencyBlurredToday: string;
  transparencyHowItWorks: string;
  transparencyAutoBlurDesc: string;
  transparencyThreeStrikeDesc: string;
  transparencyHelplinesTitle: string;
  helplineEmergency: string;
  callNow: string;
  closeLabel: string;
  // 24-Hour Ephemeral Campus Confessions Wall
  confessionsEntryBtn: string;
  confessionsTitle: string;
  confessionsSubtitle: string;
  confessionsEphemeralBadge: string;
  confessionsWriteBtn: string;
  confessionsHideFormBtn: string;
  confessionsPlaceholder: string;
  confessionsCategoryLabel: string;
  confessionsPostBtn: string;
  confessionsPostingBtn: string;
  confessionsAllCategories: string;
  confessionsSortNewest: string;
  confessionsSortRelatable: string;
  confessionsEmptyTitle: string;
  confessionsEmptySub: string;
  confessionsSharePng: string;
  confessionsCardSaved: string;
  confessionsReportBtn: string;
  confessionsReportedTag: string;
  confessionsAutoHiddenNotice: string;
  confessionsPostSuccess: string;
  confessionsSafetyRuleNote: string;
  tongEntryBtn: string;
  tongEntrySub: string;
  tongModalTitle: string;
  tongModalSubtitle: string;
  tongPickTopicLabel: string;
  tongJoinTableBtn: string;
  tongAtTableSuffix: string;
  tongEmptySeat: string;
  tongYouTag: string;
  tongWaitingOthers: string;
  tongSwitchTable: string;
  tongSwitchShort: string;
  tongChangeTopic: string;
  tongLeaveTable: string;
  tongVoteKickBtn: string;
  tongVoteKickVoted: string;
  tongVoteKickHint: string;
  tongTypingSingular: string;
  tongTypingPlural: string;
  tongSafetyBarHint: string;
  tongPlaceholder: string;
  tongSeatTapHint: string;
  // BTEB Student Toolkit (CGPA Calculator + Polytechnic ID Flex Card)
  toolkitEntryBtn: string;
  toolkitEntrySub: string;
  toolkitTitle: string;
  toolkitSubtitle: string;
  toolkitOfflineNote: string;
  toolkitTabCgpa: string;
  toolkitTabFlex: string;
  toolkitProbidhan2022: string;
  toolkitProbidhan2016: string;
  toolkitSemesterLabel: string;
  toolkitWeightLabel: string;
  toolkitGpaPlaceholder: string;
  toolkitInvalidGpa: string;
  toolkitClearAll: string;
  toolkitLoadSample: string;
  toolkitCumulativeCgpa: string;
  toolkitFinalCgpa: string;
  toolkitEarnedTotal: string;
  toolkitCompletedWeight: string;
  toolkitBtebGrade: string;
  toolkitTargetTitle: string;
  toolkitTargetSub: string;
  toolkitTargetLabel: string;
  toolkitTargetAchievable: string;
  toolkitTargetImpossible: string;
  toolkitTargetSecured: string;
  toolkitTargetCompleted: string;
  toolkitTargetEmpty: string;
  toolkitTargetInvalid: string;
  toolkitMaxPossible: string;
  toolkitCardOptionalMeta: string;
  toolkitExportCgpaBtn: string;
  toolkitShareBtn: string;
  toolkitCardSavedNotice: string;
  toolkitCardSharedNotice: string;
  toolkitFlexTitle: string;
  toolkitFlexSub: string;
  toolkitFlexCodenameLabel: string;
  toolkitFlexCodenameHint: string;
  toolkitFlexSemesterLabel: string;
  toolkitFlexMottoLabel: string;
  toolkitFlexPreviewLabel: string;
  toolkitExportFlexBtn: string;
  toolkitBackToChat: string;
}

const EN_STRINGS: UiStrings = {
  onlineNow: 'Online Now',
  onlineShort: 'Online',
  connecting: 'Connecting…',
  heroTagline: 'Talk to a random Polytechnic student — No signup, zero history.',
  heroSubtitle:
    'Instant 1-on-1 text adda with Diploma Engineering peers across 120+ Govt & Private institutes in Bangladesh. Chat freely in English, Banglish, or বাংলা — everything vanishes the moment you leave.',
  campusPulseTitle: 'Live Campus Pulse',
  activeNowLabel: 'Active Now:',
  allCampuses: 'All Polytechnic Campuses',
  activeCountSuffix: 'active',
  syncing: 'syncing',
  yourFriends: 'Your Friends',
  savedChats: 'Saved Chats',
  vibeTickerLabel: 'Campus Vibe',
  dropVibeBtn: 'Drop a Vibe',
  vibePlaceholder: 'Drop a 1-line anonymous campus vibe (max 80 chars)…',
  vibePostBtn: 'Post',
  vibeEmpty: 'No vibes yet — drop the first campus vibe!',
  vibeExpiresHint: '15m ephemeral · safety-filtered',
  sessionBlueprint: 'Session Blueprint',
  sessionBlueprintSub: 'Tune your match filters or jump straight in',
  matchMode: 'Match Mode',
  anyPolytechnic: 'Any Polytechnic',
  sameDepartment: 'Same Department',
  sameInstitute: 'Same Institute',
  department: 'Department',
  shift: 'Shift',
  optional: '(Optional)',
  interests: 'Interests',
  pickUpTo5: '(Pick up to 5)',
  agreePrefix: 'I am 18 or older and agree to the',
  communityRules: 'Community Rules',
  agreeSuffix: '(Be respectful, no sexual content, no phone numbers/links/spam, no bots).',
  startChatting: 'Start Chatting',
  privacyZeroHistory: 'Privacy (Zero History)',
  needHelp: 'Need Help?',
  lookingForStranger: 'Looking for a Polytechnic stranger...',
  searchingLabel: 'Searching',
  activeFilters: 'Active Filters',
  cancel: 'Cancel',
  stranger: 'Stranger',
  friend: 'Friend',
  disconnected: 'Disconnected',
  connectedNotice: 'Connected! Chats are temporary and deleted when you leave.',
  matchedContext: 'Matched context',
  next: 'Next',
  really: 'Really?',
  revealCampusInfo: 'Reveal Campus Info',
  revealSent: 'Reveal Sent',
  acceptReveal: 'Accept Reveal',
  addFriend: 'Add Friend',
  icebreaker: 'Icebreaker',
  miniGames: 'Mini-Games',
  arcadeGames: 'Games',
  sketchpad: 'Sketchpad',
  stamps: 'Stamps',
  typeMessage: 'Type a message...',
  reconnectingPlaceholder: 'Reconnecting…',
  chatEndedPlaceholder: 'Chat ended — tap Next to meet someone new',
  send: 'Send',
  strangerTyping: 'Stranger is typing',
  findNextStranger: 'Find Next Stranger',
  home: 'Home',
  newMessagePill: 'New message',
  chemistryLabel: 'Adda',
  chemistryLockedHint: 'Chat a bit more to unlock 1-tap Polytechnic Vibe Stamps!',
  sketchpadTitle: 'Blueprint Sketchpad',
  sketchpadSubtitle: 'Draw circuits, flowcharts or doodles live together',
  clearBoard: 'Clear',
  seenLabel: 'Seen',
  blurShieldNotice: 'Potentially inappropriate — Tap to view or Report',
  tapToView: 'Tap to view',
  reportShort: 'Report',
  leaderboardTitle: 'Top Active Polytechnics',
  leaderboardEmpty:
    'Select your Polytechnic Institute to put your campus on the live Top-5 board!',
  chatModeLabel: 'Session Mode',
  addaModeTitle: 'Adda Mode',
  addaModeSub: 'Casual campus hangout & games',
  studyModeTitle: 'Study / DUET / Career',
  studyModeSub: 'Board exams, DUET prep & freelancing',
  storyCardAction: 'Share 9:16 Story Card',
  speedSprint: 'Speed Sprint',
  poweredBy: 'Powered by',
  dailyPollTitle: "Today's Campus Poll",
  dailyPollVotes: 'votes today',
  dailyPollTapHint: 'Anonymous · 1 vote/day',
  dailyPollVotedHint: 'Voted · Live BD results',
  truthOrDare: 'Truth or Dare',
  vibeCheckShort: 'Vibe Check',
  nightOwlBadge: 'Night Owl Lab · Late-Night Adda',
  nightOwlStatus: 'Night Owl',
  lofiRainLabel: 'Lo-Fi Rain',
  lofiRainOn: 'Rain On',
  inviteCampus: 'Invite Campus',
  inviteCopied: 'Campus invite link copied!',
  inviteShared: 'Campus invite link shared!',
  inviteWelcomePrefix: 'Joining via',
  inviteWelcomeSuffix: 'invite',
  safetyTransparencyBtn: 'Safety & Transparency',
  transparencyTitle: 'Safety & Transparency',
  transparencyLiveSub: 'Live Anonymized Stats',
  transparencyBlockedLabel: 'Spam & Abuse Auto-Blocked (Today)',
  transparencySinceStart: 'since server start',
  transparencyShieldsLabel: 'Active Automated Shields',
  transparencyBlurredToday: 'auto-blurred today',
  transparencyHowItWorks: 'How Automated Shields Protect You',
  transparencyAutoBlurDesc:
    'Auto-Blur Shield instantly obscures suspicious messages before you see them, letting you tap to view or report safely.',
  transparencyThreeStrikeDesc:
    '3-Strike Auto-Ban pauses repeat offenders after 2 warnings and enforces an automatic network ban on the 3rd strike — with zero stored chat logs.',
  transparencyHelplinesTitle: 'Bangladesh 24/7 Support Helplines',
  helplineEmergency: 'National Emergency',
  callNow: 'Call',
  closeLabel: 'Close',
  confessionsEntryBtn: 'Campus Confessions (24h)',
  confessionsTitle: 'Campus Confessions',
  confessionsSubtitle: 'Anonymous 24-hour Polytechnic wall — vanishes automatically after 24h',
  confessionsEphemeralBadge: '24h Ephemeral · Zero Accounts',
  confessionsWriteBtn: 'Drop a Confession',
  confessionsHideFormBtn: 'Close Composer',
  confessionsPlaceholder:
    'Share a campus crush, lab struggle, hostel story, or DUET thought (15–280 chars)…',
  confessionsCategoryLabel: 'Category',
  confessionsPostBtn: 'Post Anonymously',
  confessionsPostingBtn: 'Posting…',
  confessionsAllCategories: 'All',
  confessionsSortNewest: 'Newest',
  confessionsSortRelatable: 'Most Relatable',
  confessionsEmptyTitle: 'No confessions here yet',
  confessionsEmptySub:
    'Be the first Polytechnic student to drop an anonymous 24h campus confession!',
  confessionsSharePng: 'Share Card (PNG)',
  confessionsCardSaved: '4:5 Confession Card PNG saved!',
  confessionsReportBtn: 'Report',
  confessionsReportedTag: 'Reported',
  confessionsAutoHiddenNotice: 'Confession hidden after community reports.',
  confessionsPostSuccess: 'Posted anonymously! Auto-deletes in 24 hours.',
  confessionsSafetyRuleNote:
    '1 post per 10 min · No phone numbers, links, social handles, or abuse.',
  tongEntryBtn: '☕ টং আড্ডা (4-Seat Table)',
  tongEntrySub: '4-Seat',
  tongModalTitle: '☕ টং আড্ডা · Tong Adda',
  tongModalSubtitle:
    'Join an anonymous 4-seat Polytechnic table by topic. Zero signup, zero chat logs.',
  tongPickTopicLabel: 'Choose a Table Topic',
  tongJoinTableBtn: 'Join 4-Seat Table',
  tongAtTableSuffix: 'at table',
  tongEmptySeat: 'Open Seat',
  tongYouTag: 'You',
  tongWaitingOthers:
    'You are first at this table! Others picking this topic will drop into the open seats live.',
  tongSwitchTable: 'Switch Table',
  tongSwitchShort: 'Switch',
  tongChangeTopic: 'Switch Topic',
  tongLeaveTable: 'Leave Table',
  tongVoteKickBtn: 'Vote Kick',
  tongVoteKickVoted: 'Voted to Kick',
  tongVoteKickHint: '2 distinct tablemate votes immediately kick + 5m cooldown.',
  tongTypingSingular: 'is typing',
  tongTypingPlural: 'are typing',
  tongSafetyBarHint: 'Tap any other seat above to vote-kick disruptive behavior.',
  tongPlaceholder: 'Chat with the table…',
  tongSeatTapHint: 'Tap seat to moderate',
  toolkitEntryBtn: '🎓 BTEB Toolkit / CGPA',
  toolkitEntrySub: 'Offline',
  toolkitTitle: 'BTEB Student Toolkit',
  toolkitSubtitle:
    'Official Probidhan 2022 & 2016 CGPA Calculator, Target Planner & 9:16 Polytechnic ID Flex Card',
  toolkitOfflineNote: '100% Private · Works offline · Saved on this phone',
  toolkitTabCgpa: 'CGPA Calculator',
  toolkitTabFlex: 'Polytechnic ID Flex Card',
  toolkitProbidhan2022: 'Probidhan 2022',
  toolkitProbidhan2016: 'Probidhan 2016',
  toolkitSemesterLabel: 'Semester',
  toolkitWeightLabel: 'Weight',
  toolkitGpaPlaceholder: '0.00–4.00',
  toolkitInvalidGpa: 'Enter 0.00 to 4.00',
  toolkitClearAll: 'Clear',
  toolkitLoadSample: 'Try Sample',
  toolkitCumulativeCgpa: 'Cumulative CGPA',
  toolkitFinalCgpa: 'Final Weighted CGPA',
  toolkitEarnedTotal: 'Earned 8-Sem Total',
  toolkitCompletedWeight: 'Completed Weight',
  toolkitBtebGrade: 'BTEB Grade',
  toolkitTargetTitle: 'Target CGPA Planner',
  toolkitTargetSub: 'Find the average GPA needed across your remaining semesters',
  toolkitTargetLabel: 'Desired Final CGPA',
  toolkitTargetAchievable: 'Required avg GPA in remaining semesters',
  toolkitTargetImpossible: 'Target exceeds 4.00 scale',
  toolkitTargetSecured: 'Already secured with your completed semesters!',
  toolkitTargetCompleted: 'All 8 semesters entered — your final CGPA is complete.',
  toolkitTargetEmpty: 'Enter a target like 3.50 or 3.75 to see your roadmap.',
  toolkitTargetInvalid: 'Target CGPA must be between 0.00 and 4.00.',
  toolkitMaxPossible: 'Max possible final CGPA',
  toolkitCardOptionalMeta: 'Optional Campus Badge on PNG (Zero Name Stored)',
  toolkitExportCgpaBtn: 'Save 4:5 CGPA Card (PNG)',
  toolkitShareBtn: 'Share PNG',
  toolkitCardSavedNotice: 'Blueprint PNG card saved to your device!',
  toolkitCardSharedNotice: 'Blueprint PNG card shared!',
  toolkitFlexTitle: 'Polytechnic ID Flex Card',
  toolkitFlexSub:
    'Create a 9:16 Dark Blueprint Story card for Facebook Stories & Polytechnic groups',
  toolkitFlexCodenameLabel: 'Anonymous Codename',
  toolkitFlexCodenameHint: 'No phone numbers, links, @handles, or real names.',
  toolkitFlexSemesterLabel: 'Current Semester',
  toolkitFlexMottoLabel: 'Polytechnic Motto / Tagline',
  toolkitFlexPreviewLabel: 'Live 9:16 Story Preview',
  toolkitExportFlexBtn: 'Download 9:16 Story PNG',
  toolkitBackToChat: 'Back to Chat',
};

const BN_STRINGS: UiStrings = {
  onlineNow: 'অনলাইনে আছেন',
  onlineShort: 'অনলাইন',
  connecting: 'যুক্ত হচ্ছে…',
  heroTagline: 'যেকোনো পলিটেকনিক শিক্ষার্থীর সাথে আড্ডা — কোনো সাইনআপ নেই, কোনো হিস্ট্রি নেই।',
  heroSubtitle:
    'বাংলাদেশের ১২০+ সরকারি ও বেসরকারি পলিটেকনিক ইনস্টিটিউটের ডিপ্লোমা ইঞ্জিনিয়ারিং শিক্ষার্থীদের সাথে তাৎক্ষণিক ১-অন-১ টেক্সট আড্ডা। লিভ করলেই চ্যাট মুছে যাবে।',
  campusPulseTitle: 'লাইভ ক্যাম্পাস পালস',
  activeNowLabel: 'এখন সক্রিয়:',
  allCampuses: 'সব পলিটেকনিক ক্যাম্পাস',
  activeCountSuffix: 'সক্রিয়',
  syncing: 'সিঙ্ক হচ্ছে',
  yourFriends: 'আপনার বন্ধু',
  savedChats: 'সেভড চ্যাট',
  vibeTickerLabel: 'ক্যাম্পাস ভাইব',
  dropVibeBtn: 'ভাইব দিন',
  vibePlaceholder: '১ লাইনের অ্যানোনিমাস ক্যাম্পাস ভাইব লিখুন (সর্বোচ্চ ৮০ অক্ষর)…',
  vibePostBtn: 'পোস্ট',
  vibeEmpty: 'এখনও কোনো ভাইব নেই — প্রথম ক্যাম্পাস ভাইবটি আপনিই দিন!',
  vibeExpiresHint: '১৫ মিনিট পর মুছে যাবে · সেফটি ফিল্টারযুক্ত',
  sessionBlueprint: 'ম্যাচিং সেটআপ',
  sessionBlueprintSub: 'ফিল্টার বেছে নিন অথবা সরাসরি চ্যাট শুরু করুন',
  matchMode: 'ম্যাচ মোড',
  anyPolytechnic: 'যেকোনো পলিটেকনিক',
  sameDepartment: 'একই ডিপার্টমেন্ট',
  sameInstitute: 'একই ইনস্টিটিউট',
  department: 'ডিপার্টমেন্ট',
  shift: 'শিফট',
  optional: '(ঐচ্ছিক)',
  interests: 'আগ্রহের বিষয়',
  pickUpTo5: '(সর্বোচ্চ ৫টি)',
  agreePrefix: 'আমার বয়স ১৮+ এবং আমি',
  communityRules: 'কমিউনিটি নিয়মাবলী',
  agreeSuffix: 'মেনে নিচ্ছি (ভদ্র থাকুন, কোনো ফোন নম্বর/লিংক/স্প্যাম বা বট নয়)।',
  startChatting: 'চ্যাট শুরু করুন',
  privacyZeroHistory: 'প্রাইভেসি (জিরো হিস্ট্রি)',
  needHelp: 'সহায়তা দরকার?',
  lookingForStranger: 'একজন পলিটেকনিক শিক্ষার্থী খোঁজা হচ্ছে...',
  searchingLabel: 'খোঁজা হচ্ছে',
  activeFilters: 'নির্বাচিত ফিল্টার',
  cancel: 'বাতিল',
  stranger: 'অপরিচিত বন্ধু',
  friend: 'বন্ধু',
  disconnected: 'বিচ্ছিন্ন',
  connectedNotice: 'যুক্ত হয়েছেন! চ্যাট সম্পূর্ণ অস্থায়ী এবং লিভ করলে মুছে যাবে।',
  matchedContext: 'ম্যাচ তথ্য',
  next: 'পরবর্তী',
  really: 'নিশ্চিত?',
  revealCampusInfo: 'ক্যাম্পাস দেখান',
  revealSent: 'অনুরোধ পাঠানো হয়েছে',
  acceptReveal: 'গ্রহণ করুন',
  addFriend: 'বন্ধু করুন',
  icebreaker: 'আইসব্রেকার',
  miniGames: 'মিনি-গেম',
  arcadeGames: 'গেমস',
  sketchpad: 'স্কেচপ্যাড',
  stamps: 'স্ট্যাম্প',
  typeMessage: 'মেসেজ লিখুন...',
  reconnectingPlaceholder: 'পুনরায় যুক্ত হচ্ছে…',
  chatEndedPlaceholder: 'চ্যাট শেষ — নতুন বন্ধুর জন্য পরবর্তী চাপুন',
  send: 'পাঠান',
  strangerTyping: 'লিখছেন',
  findNextStranger: 'নতুন শিক্ষার্থী খুঁজুন',
  home: 'হোম',
  newMessagePill: 'নতুন মেসেজ',
  chemistryLabel: 'আড্ডা',
  chemistryLockedHint: 'আরও একটু চ্যাট করলে পলিটেকনিক ভাইব স্ট্যাম্প আনলক হবে!',
  sketchpadTitle: 'ব্লুপ্রিন্ট স্কেচপ্যাড',
  sketchpadSubtitle: 'লাইভ সার্কিট, ফ্লোচার্ট বা ডুডল একসাথে আঁকুন',
  clearBoard: 'মুছুন',
  seenLabel: 'দেখেছেন',
  blurShieldNotice: 'সম্ভাব্য অনুপযুক্ত মেসেজ — দেখতে ট্যাপ করুন বা রিপোর্ট করুন',
  tapToView: 'দেখতে ট্যাপ করুন',
  reportShort: 'রিপোর্ট',
  leaderboardTitle: 'শীর্ষ সক্রিয় পলিটেকনিক',
  leaderboardEmpty:
    'আপনার ক্যাম্পাসকে লাইভ টপ-৫ তালিকায় তুলতে আপনার পলিটেকনিক নির্বাচন করুন!',
  chatModeLabel: 'সেশন মোড',
  addaModeTitle: 'আড্ডা মোড',
  addaModeSub: 'ক্যাজুয়াল ক্যাম্পাস আড্ডা ও গেম',
  studyModeTitle: 'স্টাডি / ডুয়েট / ক্যারিয়ার',
  studyModeSub: 'বোর্ড পরীক্ষা, ডুয়েট ও ফ্রিল্যান্সিং',
  storyCardAction: '৯:১৬ স্টোরি কার্ড সেভ',
  speedSprint: 'স্পিড স্প্রিন্ট',
  poweredBy: 'সহযোগিতায়',
  dailyPollTitle: 'আজকের ক্যাম্পাস পোল',
  dailyPollVotes: 'ভোট আজকে',
  dailyPollTapHint: 'অ্যানোনিমাস · দিনে ১ ভোট',
  dailyPollVotedHint: 'ভোট সম্পন্ন · লাইভ ফলাফল',
  truthOrDare: 'ট্রুথ অর ডেয়ার',
  vibeCheckShort: 'ভাইব চেক',
  nightOwlBadge: 'নাইট আউল ল্যাব · গভীর রাতের আড্ডা',
  nightOwlStatus: 'নাইট আউল',
  lofiRainLabel: 'লো-ফাই বৃষ্টি',
  lofiRainOn: 'বৃষ্টি চালু',
  inviteCampus: 'ক্যাম্পাস ইনভাইট',
  inviteCopied: 'ক্যাম্পাস ইনভাইট লিংক কপি হয়েছে!',
  inviteShared: 'ক্যাম্পাস ইনভাইট লিংক শেয়ার হয়েছে!',
  inviteWelcomePrefix: 'যুক্ত হচ্ছেন',
  inviteWelcomeSuffix: 'ইনভাইট লিংকের মাধ্যমে',
  safetyTransparencyBtn: 'সেফটি ও ট্রান্সপারেন্সি',
  transparencyTitle: 'সেফটি ও ট্রান্সপারেন্সি',
  transparencyLiveSub: 'লাইভ অ্যানোনিমাস পরিসংখ্যান',
  transparencyBlockedLabel: 'অটো-ব্লকড স্প্যাম ও হয়রানি (আজ)',
  transparencySinceStart: 'সার্ভার চালুর পর থেকে',
  transparencyShieldsLabel: 'সক্রিয় অটোমেটেড শিল্ড',
  transparencyBlurredToday: 'টি আজ অটো-ব্লার হয়েছে',
  transparencyHowItWorks: 'অটোমেটেড সেফটি শিল্ড যেভাবে কাজ করে',
  transparencyAutoBlurDesc:
    'অটো-ব্লার শিল্ড সন্দেহজনক মেসেজ দেখার আগেই ঝাপসা করে দেয় — যাতে আপনি চাইলে দেখতে বা সরাসরি রিপোর্ট করতে পারেন।',
  transparencyThreeStrikeDesc:
    '৩-স্ট্রাইক অটো-ব্যান ২য় সতর্কতার পর মেসেজ বন্ধ করে এবং ৩য় স্ট্রাইকে স্বয়ংক্রিয় ব্যান দেয় — কোনো চ্যাট লগ সংরক্ষণ ছাড়াই।',
  transparencyHelplinesTitle: 'বাংলাদেশ ২৪/৭ সহায়তা হেল্পলাইন',
  helplineEmergency: 'জাতীয় জরুরি সেবা',
  callNow: 'কল করুন',
  closeLabel: 'বন্ধ করুন',
  confessionsEntryBtn: 'ক্যাম্পাস কনফেশন (২৪ ঘণ্টা)',
  confessionsTitle: 'ক্যাম্পাস কনফেশন',
  confessionsSubtitle: 'অ্যানোনিমাস ২৪ ঘণ্টার পলিটেকনিক দেয়াল — ২৪ ঘণ্টা পর নিজেই মুছে যায়',
  confessionsEphemeralBadge: '২৪ ঘণ্টা অস্থায়ী · জিরো অ্যাকাউন্ট',
  confessionsWriteBtn: 'কনফেশন লিখুন',
  confessionsHideFormBtn: 'ফর্ম বন্ধ করুন',
  confessionsPlaceholder:
    'আপনার ক্যাম্পাস ক্রাশ, ল্যাব প্যারা, মেস লাইফ বা ডুয়েট নিয়ে মনের কথা লিখুন (১৫–২৮০ অক্ষর)…',
  confessionsCategoryLabel: 'ক্যাটাগরি',
  confessionsPostBtn: 'অ্যানোনিমাস পোস্ট করুন',
  confessionsPostingBtn: 'পোস্ট হচ্ছে…',
  confessionsAllCategories: 'সবগুলো',
  confessionsSortNewest: 'নতুনগুলো',
  confessionsSortRelatable: 'সেরা রিলেটেবল',
  confessionsEmptyTitle: 'এখনও কোনো কনফেশন নেই',
  confessionsEmptySub:
    'প্রথম পলিটেকনিক শিক্ষার্থী হিসেবে ২৪ ঘণ্টার অ্যানোনিমাস ক্যাম্পাস কনফেশন পোস্ট করুন!',
  confessionsSharePng: 'কার্ড সেভ (PNG)',
  confessionsCardSaved: '৪:৫ কনফেশন কার্ড PNG সেভ হয়েছে!',
  confessionsReportBtn: 'রিপোর্ট',
  confessionsReportedTag: 'রিপোর্ট করা হয়েছে',
  confessionsAutoHiddenNotice: 'রিপোর্টের কারণে কনফেশনটি ফিড থেকে সরানো হয়েছে।',
  confessionsPostSuccess: 'অ্যানোনিমাস পোস্ট হয়েছে! ২৪ ঘণ্টা পর নিজেই মুছে যাবে।',
  confessionsSafetyRuleNote:
    'প্রতি ১০ মিনিটে ১টি পোস্ট · ফোন নম্বর, লিংক, আইডি বা গালিগালাজ নিষিদ্ধ।',
  tongEntryBtn: '☕ টং আড্ডা (৪ সিটের টেবিল)',
  tongEntrySub: '৪ সিট',
  tongModalTitle: '☕ টং আড্ডা · ৪ সিটের টেবিল',
  tongModalSubtitle:
    'পছন্দের টপিকে ৪ জন পলিটেকনিক শিক্ষার্থীর সাথে অ্যানোনিমাস গ্রুপ আড্ডা। কোনো সাইনআপ বা হিস্ট্রি নেই।',
  tongPickTopicLabel: 'টেবিলের টপিক বেছে নিন',
  tongJoinTableBtn: 'টেবিলে বসুন',
  tongAtTableSuffix: 'জন টেবিলে',
  tongEmptySeat: 'খালি সিট',
  tongYouTag: 'আপনি',
  tongWaitingOthers:
    'এই টেবিলে আপনি প্রথম! এই টপিকে অন্য শিক্ষার্থীরা এলেই খালি সিটে যুক্ত হবে।',
  tongSwitchTable: 'টেবিল বদলান',
  tongSwitchShort: 'বদলান',
  tongChangeTopic: 'টপিক বদলান',
  tongLeaveTable: 'টেবিল ছাড়ুন',
  tongVoteKickBtn: 'ভোট কিক',
  tongVoteKickVoted: 'ভোট দেওয়া হয়েছে',
  tongVoteKickHint: '২ জন টেবিলমেটের ভোটে তাৎক্ষণিক কিক + ৫ মিনিট কুলডাউন।',
  tongTypingSingular: 'লিখছেন',
  tongTypingPlural: 'লিখছেন',
  tongSafetyBarHint: 'অশালীন আচরণে উপরের সিট ব্যাজে ট্যাপ করে ভোট-কিক করুন।',
  tongPlaceholder: 'টেবিলে মেসেজ লিখুন…',
  tongSeatTapHint: 'মডারেট করতে ট্যাপ',
  toolkitEntryBtn: '🎓 বিটিইবি টুলকিট / সিজিপিএ',
  toolkitEntrySub: 'অফলাইন',
  toolkitTitle: 'বিটিইবি স্টুডেন্ট টুলকিট',
  toolkitSubtitle:
    'অফিশিয়াল প্রবিধান ২০২২ ও ২০১৬ সিজিপিএ ক্যালকুলেটর, টার্গেট প্ল্যানার ও ৯:১৬ পলিটেকনিক আইডি ফ্লেক্স কার্ড',
  toolkitOfflineNote: '১০০% প্রাইভেট · অফলাইনেও কাজ করে · এই ফোনেই সেভ',
  toolkitTabCgpa: 'সিজিপিএ ক্যালকুলেটর',
  toolkitTabFlex: 'পলিটেকনিক আইডি কার্ড',
  toolkitProbidhan2022: 'প্রবিধান ২০২২',
  toolkitProbidhan2016: 'প্রবিধান ২০১৬',
  toolkitSemesterLabel: 'সেমিস্টার',
  toolkitWeightLabel: 'ওয়েট',
  toolkitGpaPlaceholder: '০.০০–৪.০০',
  toolkitInvalidGpa: '০.০০ থেকে ৪.০০ লিখুন',
  toolkitClearAll: 'রিসেট',
  toolkitLoadSample: 'স্যাম্পল দেখো',
  toolkitCumulativeCgpa: 'বর্তমান সিজিপিএ',
  toolkitFinalCgpa: 'চূড়ান্ত ওয়েটেড সিজিপিএ',
  toolkitEarnedTotal: '৮-সেমিস্টার অর্জিত পয়েন্ট',
  toolkitCompletedWeight: 'সম্পন্ন ওয়েট',
  toolkitBtebGrade: 'বিটিইবি গ্রেড',
  toolkitTargetTitle: 'টার্গেট সিজিপিএ প্ল্যানার',
  toolkitTargetSub: 'বাকি সেমিস্টারগুলোতে গড়ে কত জিপিএ লাগবে হিসাব করুন',
  toolkitTargetLabel: 'লক্ষ্য চূড়ান্ত সিজিপিএ',
  toolkitTargetAchievable: 'বাকি সেমিস্টারগুলোতে প্রয়োজনীয় গড় GPA',
  toolkitTargetImpossible: 'এই টার্গেট ৪.০০ স্কেলের বেশি',
  toolkitTargetSecured: 'আপনার সম্পন্ন সেমিস্টারেই এই টার্গেট অর্জিত!',
  toolkitTargetCompleted: '৮টি সেমিস্টারই যুক্ত হয়েছে — চূড়ান্ত ফলাফল তৈরি।',
  toolkitTargetEmpty: 'রোডম্যাপ দেখতে ৩.৫০ বা ৩.৭৫ এর মতো টার্গেট লিখুন।',
  toolkitTargetInvalid: 'টার্গেট সিজিপিএ ০.০০ থেকে ৪.০০ এর মধ্যে হতে হবে।',
  toolkitMaxPossible: 'সর্বোচ্চ সম্ভাব্য সিজিপিএ',
  toolkitCardOptionalMeta: 'কার্ডে ঐচ্ছিক ক্যাম্পাস ব্যাজ (নাম লাগে না)',
  toolkitExportCgpaBtn: '৪:৫ সিজিপিএ কার্ড সেভ (PNG)',
  toolkitShareBtn: 'শেয়ার PNG',
  toolkitCardSavedNotice: 'ব্লুপ্রিন্ট PNG কার্ড ডিভাইসে সেভ হয়েছে!',
  toolkitCardSharedNotice: 'ব্লুপ্রিন্ট PNG কার্ড শেয়ার হয়েছে!',
  toolkitFlexTitle: 'পলিটেকনিক আইডি ফ্লেক্স কার্ড',
  toolkitFlexSub:
    'ফেসবুক স্টোরি ও পলিটেকনিক গ্রুপের জন্য ৯:১৬ ডার্ক ব্লুপ্রিন্ট স্টোরি কার্ড বানান',
  toolkitFlexCodenameLabel: 'অ্যানোনিমাস কোডনেম',
  toolkitFlexCodenameHint: 'ফোন নম্বর, লিংক, @হ্যান্ডেল বা আসল নাম দেওয়া নিষিদ্ধ।',
  toolkitFlexSemesterLabel: 'বর্তমান সেমিস্টার',
  toolkitFlexMottoLabel: 'পলিটেকনিক মোটো / ট্যাগলাইন',
  toolkitFlexPreviewLabel: 'লাইভ ৯:১৬ স্টোরি প্রিভিউ',
  toolkitExportFlexBtn: '৯:১৬ স্টোরি PNG ডাউনলোড',
  toolkitBackToChat: 'চ্যাটে ফিরুন',
};

export function getUiStrings(lang: UiLanguage): UiStrings {
  return lang === 'bn' ? BN_STRINGS : EN_STRINGS;
}
