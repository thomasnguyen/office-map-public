# Potential impact: the facts, with sources

Research date: 2026-12-04. Every quote below was read on the live page that day unless it says otherwise.

Office Map has no customers and no usage data. So this page doesn't claim impact. It shows that the problem is real, that the people who have it already work in Jira Service Management, and what the alternatives cost. Every figure links to a public page a judge can open.

Source types used:
- **Atlassian**: Atlassian's own product pages, investor letters or earnings calls.
- **Independent study**: a government lab or a study with no product to sell.
- **Survey (vendor)**: a survey run or paid for by a company that sells software in this space. Real data, but the questions are framed to suit the product.
- **Vendor**: a company's own claim or analysis of its own data.
- **Anecdote**: one person, in public, in their own words.

## 1. Top 8 facts for Devpost, ranked by strength

### 1. Jira Service Management is already a big, mostly non-IT product

**Story line:** Atlassian's Service Collection passed 70,000 customers this year, and Atlassian says over 60% of them use it for work outside IT.

- **Sources:** [Atlassian Q1 FY27 earnings call transcript (Nov 2026)](https://s206.q4cdn.com/270053503/files/doc_financials/2027/q1/Atlassian-First-Quarter-Fiscal-Year-2027-Earnings_Transcript.pdf); [Atlassian Q3 FY26 shareholder letter (Apr 2026)](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)
- **Quotes:** "The Service Collection has now surpassed 70,000 customers, with ARR continuing to grow over 30% as we continue to take market share." / "Today over 60% of Service Collection customers use it for non-IT functions. HR, legal, finance and marketing teams that previously managed requests through email and spreadsheets are now running structured, measurable workflows on our platform."
- **Type:** Atlassian (investor material).
- **Caveat:** This is not a facilities count. Atlassian names HR, legal, finance and marketing, not facilities. The two numbers come from different quarters, so don't multiply them. The SEC copy of the Q3 letter reportedly says "instances" rather than "customers" (not checked by me). Service Collection bundles JSM with Assets and Customer Service Management, so it isn't only JSM.

### 2. Atlassian ships a facilities template and names facilities customers

**Story line:** JSM comes with a free Facilities service management template, and Atlassian's own letter to shareholders tells the story of a company whose facilities requests were "scattered across inboxes" before JSM.

- **Sources:** [Atlassian: Facilities service management template](https://www.atlassian.com/software/jira/templates/facilities-service-management); [Atlassian Q3 FY26 shareholder letter (MillerKnoll)](https://www.atlassian.com/blog/company-news/shareholder-letter-q3fy26)
- **Quotes:** "Facilities service management template. Manage requests for maintenance, moving, and event planning." Key features listed: "Request types, Forms, Help portal, Queues, Assets." / "Before Jira Service Management, service requests for marketing, finance, ops and facilities were scattered across inboxes. MillerKnoll rolled out a 'JSM‑first' intake model..."
- **Type:** Atlassian.
- **Caveat:** Atlassian publishes no count of how many projects use the template. MillerKnoll moved several functions at once; facilities is one of four named, and no facilities numbers are given.

### 3. People have asked for exactly this in the Atlassian Community

**Story line:** A JSM admin asked the Atlassian Community for "a map view of each floor" where reporters could "drop a little pin", and for a way to spot issues already reported so there would be "fewer repeat tickets". The first reply: "I don't know any solutions on the Atlassian Marketplace."

- **Source:** [Atlassian Community: Has anyone tried to add a "interactive map" as a field for jira portal?](https://community.atlassian.com/forums/Jira-Service-Management/Has-anyone-tried-to-add-a-quot-interactive-map-quot-as-a-field/qaq-p/1114580)
- **Quotes:** "This was based around having a map view of each floor and able to drop a little pin of where the issue is." / "the user is complaining about the aircon or some leak that is happening. They might not know their seat number off by heart so just clicking it on a map (like dropping a pin) will make it easier for them to report the issue." / "Being able to work out trends as well to see if it's already been reported would be great too, then there would be fewer repeat tickets about the same problem." / Reply: "I don't know any solutions on the Atlassian Marketplace but it sounds really interesting!"
- **Type:** Anecdote.
- **Caveat:** One person, and the thread is old (question ID 1114580, around 2019). A later reply recommends GeoData for Jira, an outdoor map app, so "nothing exists" is too strong; "nothing for indoor floor plans" is what our Marketplace search found (see section 3). A second, newer thread asks for a visual building plan of Assets rooms (see section 3).

### 4. Planned maintenance is cheaper than fixing things as they break

**Story line:** The US Department of Energy's maintenance guide puts the saving from preventive maintenance over purely reactive maintenance at 12% to 18% on average. Spotting the room that keeps breaking is the first step from one to the other.

- **Source:** [PNNL / US DOE FEMP: O&M Best Practices, Maintenance Approaches](https://www.pnnl.gov/projects/om-best-practices/maintenance-approaches)
- **Quote:** "In addition to an increase in reliability, monetary savings are greater than those of a program that only uses reactive maintenance. Studies indicate that this savings can amount to as much as 12% to 18% on average." It lists "Estimated 12% to 18% cost savings over reactive maintenance program."
- **Type:** Independent study (US government lab guide, citing FEMP 2010).
- **Caveat:** The guide doesn't name the underlying studies, and they are about building and plant equipment, not office request queues. Office Map flags repeats; it doesn't schedule preventive maintenance. Don't use the common "reactive costs 3 to 5 times more" line: [ReliaMag traced it](https://reliamag.com/topics/guides/reactive-maintenance-cost-multiplier) and DOE never says it.

### 5. Teams ask for information their system already holds

**Story line:** In Limble's 2026 survey of 686 US maintenance professionals, 71% said someone on their team had asked for information their maintenance system already contained.

- **Source:** [Manufacturing Dive on the Limble State of Maintenance survey (2026)](https://www.manufacturingdive.com/news/maintenance-teams-downtime-AI-limble/832416)
- **Quote:** "Although 82% of survey respondents said their organization uses a computerized maintenance management system, only 39% said their entire team uses it regularly, and 71% reported that someone on their team asked for information that their CMMS already contained."
- **Type:** Survey (vendor). Limble sells a CMMS. Sample: 686 US maintenance and operations professionals, 2026.
- **Caveat:** About CMMS users, mostly industrial, not JSM facilities teams. It supports "the history exists but nobody sees it", which is what room notes are for. It says nothing about location.

### 6. Employees want to report problems and see what happened

**Story line:** In a 2026 survey of 750 US office workers, almost 40% said they want a system where they can report issues and see follow-through. Only about a quarter would tell management when something seems off.

- **Source:** [Facilities Dive on the GPS Air worker survey (2026)](https://www.facilitiesdive.com/news/air-quality-more-important-than-high-end-amenities-worker-survey/816834)
- **Quotes:** "Almost 40% said they want a system in which they can report issues and see follow-through." / "About a quarter of workers said they would report it to management or HR if the environment seemed off. About a fifth said they would power through and endure it."
- **Type:** Survey (vendor). GPS Air sells air-quality equipment. Sample: 750 US employees working in non-remote settings at least once a week, 2026.
- **Caveat:** The survey is about air quality and comfort, not reporting tools in general. "Almost 40%" is the article's wording; don't round it to 40%.

### 7. A lot of repair work is the same repair again

**Story line:** A facilities services company that looked at its own work orders found 19% of repair work orders come within 30 days of the previous repair.

- **Source:** [Vixxo: The First Trip Fix Crisis](https://www.vixxo.com/facilities-management-news/the-first-trip-fix-crisis?hs_amp=true)
- **Quotes:** "Nineteen percent of repair work orders occur within thirty days of the previous repair." / "A Vixxo study of more than 3.75 million work orders found that... Repeat visits add an average of three hundred to six hundred dollars in cost."
- **Type:** Vendor (Vixxo sells outsourced facilities management).
- **Caveat:** Undated page, no method published. Vixxo's clients are retail, restaurant, convenience and grocery chains, not offices. The page doesn't say the 19% comes from the 3.75 million work order study. Use it as "repeats are common", not as an office figure.

### 8. The alternative is a second paid tool

**Story line:** A team on JSM already pays per agent, and the people reporting problems are free. A separate maintenance system such as UpKeep starts at $24 per user per month, on top.

- **Sources:** [Atlassian Service Collection pricing](https://www.atlassian.com/software/jira/service-management/pricing); [UpKeep pricing](https://www.upkeep.com/pricing)
- **Quotes:** Atlassian: "Standard ... $21.50 per agent / month" and "Up to 100,000 agents (licensed users) to work on requests from unlimited customers (unlicensed users)." UpKeep: "Essential $24 /user/mo. Small teams or single-site operations getting off spreadsheets/paper for the first time."
- **Type:** Vendor pricing pages (Atlassian and UpKeep).
- **Caveat:** Prices on the day I looked; both change. UpKeep also has free requester accounts, so the saving is the technician seats, not the reporters. Office Map has no price yet, so we can't claim a saving, only that it avoids a second system. Other CMMS prices are in section 3.

## 2. What would prove demand

None of the above shows that anyone wants Office Map. It shows the problem and the place it lives. With the first teams that install it, I would measure:

- **Follow-ups for location.** Share of requests where an agent has to ask "where exactly?", before and after reporters can pin a room. Counted from comments on the first replies.
- **Repeats caught.** How many requests the repeat flag puts together, and how many of those an agent agrees are one problem. If agents dismiss most flags, the feature is noise.
- **Room notes read.** How often a reporter sees a room note before filing, and how often they then don't file, because the note already answers it.
- **Time to first useful reply** on requests with a pinned room versus without, on the same site.
- **Retention.** Whether the team still opens the map after the first month.

Until those exist, the Devpost should say plainly that there are no users yet.

## 3. Everything else found, by topic

### Requests without a location, and the follow-up

- [FMI Works: Common maintenance request challenges](https://www.fmiworks.com/articles/common-maintenance-request-challenges) (vendor, undated): "Requests that simply state that a tap is broken, but don't specify a location for example, will require follow up with the facility user, or investigation by the facilities team. This results in wasted time for the facilities team, either engaging in back-and-forth emails, or by physically assessing the situation." Also: "Maintenance requests are most often submitted via email." No numbers.
- [eWorkOrders: Lost maintenance requests](https://eworkorders.com/eliminate-lost-maintenance-requests-work-order-tracking/) (vendor): requests "often stall before becoming a work order because critical fields are blank", listing "no asset ID, no location, no priority level."
- [JLL State of FM Technology 2024](https://res.cloudinary.com/jll-am-cdn/images/v1725988433/WPCOE/www.jllt.com/The-State-of-Facilities-Management-Technology-2024-Report/The-State-of-Facilities-Management-Technology-2024-Report.pdf?_i=AA) (survey, vendor: JLL sells Corrigo FM software; FM practitioners mainly in North America, June 2024; sample size not shown in the parts I read): "HVAC repair is the top reactive work order category for 71.7% of respondents", then plumbing, janitorial and electrical. Tracking work order progress was the task most "primed for automation" (44.1%). A "too cold" ticket with no room is close to useless, so this supports location, but the survey doesn't say so.
- American University in Cairo QR case study ([LinkedIn](https://www.linkedin.com/pulse/impact-qr-codes-facility-management-case-study-fast-iofuf), anecdote, from the earlier notes, not re-read): several rooms numbered 1004, each on a different air handler. A room number alone can be ambiguous.
- Facilities Dive quotes an InfraMappa executive citing an IFMA survey: "Sixty percent of facility managers waste up to 20% of their time just looking for information" ([Facilities Dive](https://www.facilitiesdive.com/news/better-data-management-can-speed-facility-maintenance-by-20-inframappa/817899)). Second-hand, from a vendor. I couldn't find the IFMA survey itself, so it stays out of the top 8.
- **Not usable:** Oxmaint's "23 minutes per work order" on location, credited to a "2024 Maintenance Technology survey" that I couldn't find. Zoidii's "15 minutes of back-and-forth per request" has no method. Leave both out.
- **Gap:** I found no independent study that measures how often requests lack a location or what the follow-up costs.

### Repeat problems, reactive versus planned work

- [UpKeep State of Maintenance 2026, via Facilities Dive](https://www.facilitiesdive.com/news/only-26-of-maintenance-is-preventive-upkeep-survey/813208) (survey, vendor; about a quarter of respondents run facilities or property management): "30.9% have maintenance programs that are mostly reactive; 7.3% are fully proactive." The headline says "Only 26% of maintenance is preventive."
- [Vixxo](https://www.vixxo.com/facilities-management-news/the-first-trip-fix-crisis?hs_amp=true) (vendor): "Callback volumes range from fifteen to twenty five percent in underperforming networks" and "Stores with high callback volume spend twelve to twenty percent more per asset per year."
- [ReliaMag: tracing the DOE claim](https://reliamag.com/topics/guides/reactive-maintenance-cost-multiplier) (independent trade press, from the earlier notes): DOE never states "3 to 5 times"; its own table implies about 1.4 times.
- MaintainX community post on repeat ratios of 77.7% and 87.7% ([thread](https://community.getmaintainx.com/industry-q-a-7/state-of-industrial-maintenance-report-2024-topic-2-preventive-maintenance-gap-239?postid=604), anecdote): "repeat" there likely includes scheduled work orders. Don't use.
- r/maintenance: a tech at a tech-company office noticed about ten broken toilet seat work orders over six years, all in women's restrooms ([Reddit](https://www.reddit.com/r/maintenance/comments/1hx3ebp/all_my_broken_toilet_seat_work_orders_are_in), anecdote, from the earlier notes). A room-type pattern spotted by memory, not by a tool.

### Facilities in Jira Service Management

- Atlassian has pitched JSM to facilities teams since 2018 ([Atlassian blog](https://www.atlassian.com/blog/jira-service-management/atlassian-extends-jira-service-desk-to-hr-legal-and-facilities-teams)).
- The template page links a guide on how Atlassian's own Workplace Experience team runs its offices in JSM, and an ISS World customer story ([template page](https://www.atlassian.com/software/jira/templates/facilities-service-management)).
- Assets came to Service Collection Standard in 2026, with "5,000 objects a month at no extra cost", and the announcement names facilities ([Atlassian Community](https://community.atlassian.com/forums/discussion/3175576/assets-is-now-part-of-service-collection-standard), from the earlier notes, not re-read). This means more teams can model buildings, floors and rooms.
- [Atlassian Community: Is it possible to create a building plan visually in Jira?](https://community.atlassian.com/forums/Jira-Service-Management/Is-it-possible-to-create-a-building-plan-visually-in-Jira/qaa-p/3150284) (anecdote): "I would like to have a building plan, but without an app. Is there such a thing? For example, I have a new object type called 'Location,' with room numbers and information about which monitors, etc. are in each room." The accepted answer points to the Assets schema graph, which is a node diagram, not a plan.
- A Sofia office and hotel operator runs facility requests in JSM ([Atlassian Community App Central](https://community.atlassian.com/forums/App-Central-articles/How-two-Marketplace-apps-support-everyday-facility-services-in/ba-p/3198001), partner article, from the earlier notes). A coordinator: "We used to spend a surprising amount of time just keeping track of calls and changes… Now the information is simply there."
- Native cascading select fields stop at two levels, so Building, Floor, Room doesn't fit without Assets or an app ([Atlassian KB](https://support.atlassian.com/jira/kb/jira-data-center-how-to-create-dependent-cascading-lists-in-jira), from the earlier notes; the KB is for Data Center, and Cloud docs describe the same two lists).
- **Gap:** Atlassian publishes no number for facilities projects or template use.

### Employee experience of reporting

- [GPS Air via Facilities Dive](https://www.facilitiesdive.com/news/air-quality-more-important-than-high-end-amenities-worker-survey/816834) (survey, vendor, 750 US workers, 2026): "60% said they would be reassured by updates about cleaning, maintenance and building conditions."
- IFMA members ranked "too cold" and "too hot" as the top two office complaints ([Buildings.com, 2003 survey](https://www.buildings.com/industry-news/article/10194754/ifma-survey-ranks-top-10-office-complaints-), independent, old). Temperature complaints are tied to a zone, which is why location matters for them.
- [Tactic: workplace request management](https://www.gettactic.com/blog/how-to-build-a-workplace-request-management-system) (vendor): "Employees usually care about three things when they report a workplace issue: knowing where to submit it, receiving a response, and seeing that the issue is progressing."
- **Gap:** no survey found on how many employees don't know where or how to report an office problem.

### What the alternatives cost

- Service Collection Premium: "$55.28 per agent / month" ([Atlassian pricing](https://www.atlassian.com/software/jira/service-management/pricing)). JSM also has a free plan for up to three agents (same page).
- UpKeep Premium: "$55" per user per month; Professional and Enterprise are quote only ([UpKeep pricing](https://www.upkeep.com/pricing)).
- From the earlier notes (third-party pages, not re-read): MaintainX Essential $20 per user per month on annual billing, Premium $65; Limble Standard about $28; Fiix Basic $45; Eptura and OfficeSpace quote only; Floor Plan Mapper from $28 a month. See `research_notes/.../competitors_and_marketplace_gap.md` for links.
- Marketplace search on 2026-12-03 found no app that puts JSM requests on an indoor floor plan. The nearest apps are outdoor maps (GeoData for Jira, 79 installs; Maps Cloud, 227) and desk booking (Office Manager, 28 installs). Install counts are a snapshot. Low counts cut both ways: the gap is real, and demand for map apps in JSM has so far been small.

### Counter-evidence worth knowing

- In a one-floor office, "which bathroom?" is one message. Location pain grows with floors, buildings, hot desks and outside contractors (FMI Works, vendor; the QR codes article is linked in `research_notes/.../location_pain_evidence.md`, section 6).
- Industry surveys (UpKeep 2026, Limble 2026) list staffing, budget and reactive overload as top problems. Neither mentions location.
- QR codes on rooms already solve location capture in most CMMS tools. Office Map's case is for teams that run requests in JSM and won't buy a second system.
