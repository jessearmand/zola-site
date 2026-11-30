+++
title = "Camera Industry's Software Problem: A Lens from the Codebase"
description = "Years of working with Insta360 and DJI SDKs left me asking why great camera hardware ships with weak software, and what an open 360° standard would need."
date = 2025-12-07T00:00:00+08:00
updated = 2026-11-30
tags = ["cameras", "software", "SDK", "360 cameras", "DJI", "Insta360", "robotics", "machine vision", "AI"]
+++

_Updated November 30, 2026. I first published this in December 2025. A lot moved in a year: Insta360 froze and reorganized its SDK repos, launched a 360° drone, and started publishing AI research under a separate GitHub org. The FCC put foreign-made drones on its Covered List. GoPro agreed to be bought by an optics company. I've updated the examples and links, added the iOS SDK, where most of my own work was, and moved Insta360's AI work into [a separate post](@/2026-11-30-insta360-ai-separate-track.md). The thesis hasn't changed._

About five years ago, I started experimenting with Insta360 and DJI SDKs. Since then, I've prototyped integrations and attempted to bring them into production applications: processing wide-angle and 360° footage from Insta360 cameras, building drone integrations with DJI's ecosystem within allocated project windows. (I haven't yet explored DJI's action cameras or their Osmo 360 line.) In that time, one thing has become painfully clear: the hardware these companies ship is genuinely impressive. But somewhere around my hundredth encounter with undocumented API behavior, my attempt to reverse-engineer the logic inside their libraries, and yet another mobile app update that somehow doesn't improve the user experience, I started thinking about the bigger picture.

This isn't a rant about bad documentation. It's an attempt to understand why the camera, and drone-camera, industry is where it is, where it's heading, and why companies making some of the best optics and sensors in the world seem incapable of shipping software worthy of their hardware.

---

## The State of Things: Hardware Paradise, Software Neglect

Let me start by giving credit where it's due.

The 360° camera market is brutally competitive. In 2025, Insta360 shipped the X5, DJI entered the market with the Osmo 360, and GoPro finally delivered the Max 2 after six years of silence. In 2026 the pace didn't slow down. Insta360's [X6](https://www.insta360.com/blog/insta360-x6-launch.html) moved to dual 1/1.1" sensors and a three-chip design. DJI answered with the [Osmo 360 II](https://www.dpreview.com/news/dji-osmo-360-ii-announcement/), which shoots 8K/60 and has replaceable lenses. These cameras shoot 8K, offer "AI-powered" stabilization (whatever that means in marketing), and, at least on paper, can record for over an hour without thermal throttling.

Action cameras have climbed the same curve. DJI is on the Osmo Action 6. GoPro launched a new [MISSION 1 series](https://investor.gopro.com/press-releases/press-release-details/2026/GoPro-Announces-Second-Quarter-Results/default.aspx). Insta360's Ace Pro 2 shoots 8K with a flip-out screen aimed squarely at vloggers. Tiny cameras like the Insta360 Go line clip to your shirt and disappear.

From a pure hardware perspective, we're living in a golden age. Sensors are bigger. Stabilization is better. Thermal engineering is exceptional. The form factors keep shrinking.

And yet.

When I try to _use_ these cameras for anything beyond point-and-shoot, everything falls apart.

The mobile apps are sluggish and bloated. The editing workflows feel like they were designed by people who have never tried to edit footage under time pressure. The SDKs feel like artifacts carved out of the main app late in development: barely tested, inconsistently maintained, and full of surprising behavior you discover only by crashing into it.

These SDKs exist so a company can claim "we have an SDK," not to seed a real third-party ecosystem.

---

## The Silent Failure Culture

You don't have to take my word for it. Just browse the GitHub repos for the official SDKs: [iOS-SDK](https://github.com/Insta360Develop/iOS-SDK/issues), [Android-SDK](https://github.com/Insta360Develop/Android-SDK/issues) (formerly CameraSDK-Android), and [Insta360_OSC](https://github.com/Insta360Develop/Insta360_OSC/issues).

What you find isn't a list of exotic edge cases. It's fundamental functionality that doesn't work reliably.

Most of my own work was on the iOS SDK, so I'll start there. The open issues in the iOS repository fall into a few groups:

- **Packaging.** The frameworks are tangled together. The camera-control framework hard-links the media framework, so an app that only controls the camera still ships a 118.8 MB binary. There's an undeclared dependency on SSZipArchive, duplicate Objective-C classes across two frameworks, and version numbers inside the frameworks that don't match the release ([#58](https://github.com/Insta360Develop/iOS-SDK/issues/58), [#60](https://github.com/Insta360Develop/iOS-SDK/issues/60), [#61](https://github.com/Insta360Develop/iOS-SDK/issues/61), [#79](https://github.com/Insta360Develop/iOS-SDK/issues/79), [#84](https://github.com/Insta360Develop/iOS-SDK/issues/84)).
- **App Store review.** The SDK references Apple's `ExternalAccessory` framework for USB, so App Review asks for MFi documentation that Insta360 doesn't provide, even when the app only uses Wi-Fi and Bluetooth ([#82](https://github.com/Insta360Develop/iOS-SDK/issues/82)).
- **No iOS Simulator.** Developers asked for an Apple silicon simulator build in 2024. Version 1.9.2 had one, and 1.10.4 dropped it again ([#44](https://github.com/Insta360Develop/iOS-SDK/issues/44), [#83](https://github.com/Insta360Develop/iOS-SDK/issues/83)).
- **Missing data and lagging camera support.** X4 videos recorded through the SDK came out without gyroscope and accelerometer data, and SDK support trailed behind new camera models ([#37](https://github.com/Insta360Develop/iOS-SDK/issues/37), [#42](https://github.com/Insta360Develop/iOS-SDK/issues/42)).
- **Connection and capture behavior.** A camera firmware update made photo capture time out until a newer firmware arrived. Disconnecting doesn't tell the camera the app is gone, and stopping a long recording outlasts the SDK's own command timeout, with no documented result ([#63](https://github.com/Insta360Develop/iOS-SDK/issues/63), [#78](https://github.com/Insta360Develop/iOS-SDK/issues/78), [#85](https://github.com/Insta360Develop/iOS-SDK/issues/85)).

Look at who these problems hurt. Every one of them shows up when someone outside Insta360 tries to put the SDK into their own app: linking the frameworks, keeping the app size reasonable, running tests on the Simulator, getting through App Review, and getting the sensor data out of a recording. Insta360's own app doesn't hit them in the same way. It's built by the team that owns the code, so it doesn't depend on a prebuilt binary, it can match firmware and app releases internally, and the size of the media framework doesn't matter when the app needs the media framework anyway. None of these bugs show up in a review of the camera or in the Insta360 app's ratings.

That, I think, is why they wait. A bug that breaks the Insta360 app gets fixed before launch. A bug that only breaks a third-party integration costs Insta360 nothing visible, so it sits in the queue behind the next camera.

The Android repository has the same kind of problems, and these are more basic:

- Developers debugging for weeks why their apps crash instantly when opening a preview stream ([Issue #115](https://github.com/Insta360Develop/Android-SDK/issues/115)).
- Capture listeners, callbacks that tell your app "the camera finished taking a photo," simply not triggering on newer models ([Issue #108](https://github.com/Insta360Develop/Android-SDK/issues/108)).
- Basic record commands like `startNormalCapture`, `startHDRCapture`, and `startNormalRecord` failing to function correctly on the X5 ([Issue #109](https://github.com/Insta360Develop/Android-SDK/issues/109)).
- Android 14 connection failures over Wi-Fi, a critical blocker for any modern mobile app ([Issue #66](https://github.com/Insta360Develop/Android-SDK/issues/66)).
- Software updates breaking older hardware support, with capture status listeners going silent on the X2 after an upgrade ([Issue #112](https://github.com/Insta360Develop/Android-SDK/issues/112)).

Every issue cited here is still open.

APIs that worked for the X3 and X4 quietly broke on the X5 without a single line of documentation explaining the change. Critical issues acknowledged by multiple developers across months sit with zero official response.

### What changed in 2026, and what didn't

To be fair, Insta360 did not stand still. In July 2026 it stopped maintaining the individual SDK repos. The README of each one now points to a new documentation site, [Insta360-Developer_Docs](https://github.com/Insta360Develop/Insta360-Developer_Docs). The docs are better than what they replaced. They include dated release notes and error code tables.

The SDKs changed unevenly:

- The Android SDK was rewritten as [V2.x](https://insta360develop.github.io/Insta360-Developer_Docs/en/x/android/changelog). The X, ACE, and GO series now share one API, and the V2.1.5 release notes say it plainly: "Fully reworked APIs, not compatible with 1.x.x; upgrading requires re-integration." V2 also exposes per-frame gyroscope data from media files.
- The iOS SDK got no rewrite. It is still version 1.x (1.11.3 in October 2026), still X series only, and still a set of Objective-C XCFrameworks that you drag into your project by hand, plus SSZipArchive and a `TO_B_SDK=1` build flag. The [docs](https://github.com/Insta360Develop/Insta360-Developer_Docs) mention no Swift Package Manager or CocoaPods support and don't state a minimum iOS version. The 2026 releases added X6 support and fixed an X6 bug where captures returned no file URL.
- The desktop Media SDK added a [file-trailer parser](https://insta360develop.github.io/Insta360-Developer_Docs/en/x/desktop/changelog) in version 3.1.5 that extracts camera model, firmware version, serial number, IMU data, and exposure time.
- A new [Link-SDK](https://github.com/Insta360Develop/Link-SDK) for the Link webcams appeared in August 2026, on public GitHub with no application form and with macOS support.

An explicit breaking-change notice is exactly what I asked for in the original version of this post. So is IMU data from the media pipeline. That's real progress, but so far most of it went to Android and desktop.

What didn't change is the feedback loop. Freezing the repos left 377 open issues across the six legacy SDK repos without a resolution, 67 of them on iOS and 113 on Android. Developers kept filing issues there anyway. In 2026, 64 issues were opened on the iOS, Android, desktop camera, desktop media, and OSC repos. 43 of them have no comments at all, and only 6 got any reply from Insta360. On iOS it was 16 new issues, 11 with no comments, and 3 with a reply. The last reply from an Insta360 account on any of those five repos was on [March 24, 2026](https://github.com/Insta360Develop/iOS-SDK/issues/77). The 360° SDKs still sit behind an [application form](https://www.insta360.com/sdk/apply). The desktop Media SDK still has no macOS build.

The sharpest example is Insta360's own drone. The Antigravity A1, a 360° drone incubated by Insta360 and launched in December 2025, records `.insv` files. In August 2026 a developer reported that the desktop Media SDK [fails to stitch A1 video](https://github.com/Insta360Develop/Desktop-MediaSDK-Cpp/issues/75). As I write this, that issue has no reply.

This creates a development environment where you're not simply writing code: you're constantly reverse-engineering the device just to detect which parts of the API are real and which are illusions.

This is not how a platform behaves. It's how a side-product behaves.

DJI is simpler to describe: there is no SDK for its handheld cameras. When a developer asked in August 2025 whether the Osmo 360 would get one, DJI support [answered](https://github.com/dji-sdk/Mobile-SDK-Android-V5/issues/619) "there are currently no plans for OSMO 360 to support SDK." The gap is being filled by people like the author of [osmosis](https://github.com/KonradIT/osmosis), a third-party Android client built on a reverse-engineered DJI protocol.

---

## How Did We Get Here? The Hardware Company Trap

To understand this, you have to look at how companies like Insta360 and DJI are structured.

Both emerged from Shenzhen's hardware ecosystem, the most advanced manufacturing cluster for consumer electronics on the planet. If you need sensors, motors, battery systems, precision optics, or thermal assemblies built at scale and speed, Shenzhen is the place.

That heritage shapes everything:

- Their best engineers work on hardware: sensor tuning, stabilizing algorithms, gimbals, custom silicon, thermal models.
- Software is viewed as **COGS**: a cost required to make hardware shippable, not a product in itself.
- SDKs are maintained by whoever has bandwidth, they can be junior staff or contractors.
- Tools, documentation, and developer experience are subordinate to hardware deadlines.

When the hardware team says, "We launch on the 15th," the software team ships whatever they have. Quality is optional. Schedules are not.

This isn't malice. It's incentives.

Hardware companies measure success in units shipped, defect rates, and BOM costs. Software quality cannot be tracked in those dashboards. So it atrophies.

---

## The Talent Problem

The other elephant in the room: if you're a strong iOS or Android engineer today, you have options.

You can:

- Work at Apple, shipping apps used by billions.
- Join Google or Meta and work on cutting-edge ML or CV.
- Join a frontier AI lab—OpenAI, Anthropic, xAI, or DeepMind—building applications on foundation models.
- Join a startup with real equity upside.
- Or… work on a camera company's mobile app team, maintaining an overburdened editing interface that gets deprioritized whenever a new camera is about to launch.

The gravitational pull toward frontier AI companies is particularly strong right now. The best mobile, frontend, and backend engineers are flocking to labs building the next generation of AI applications. The compensation is competitive, the problems are novel, and the sense of working on something historically significant is hard to match.

There's also a structural shift happening in mobile development itself. Cross-platform frameworks—React Native, Flutter, Kotlin Multiplatform—have become mature enough that many companies are consolidating their mobile teams. Native iOS and Android specialists are finding fewer opportunities unless they work at companies where platform-specific optimization genuinely matters. For hardware companies that aren't operating at the frontier of what's possible, this compounds the recruiting problem: why specialize in native development for a camera app when the industry is moving toward cross-platform, and the most interesting native work is happening at Apple or in AI labs?

It's not hard to see why recruiting world-class software engineers is difficult for hardware-centric companies.

The result:

- Understaffed software teams
- Contractors building to spec
- Talented engineers who love cameras but lack institutional support
- Architecture shaped by deadlines, not design
- Accreted APIs layered over technical debt
- Sparse test coverage
- "Just ship it" engineering culture

You can feel all of this in the SDKs: inconsistent error handling, missing documentation, features bolted onto brittle codepaths.

---

## Is It Fixable?

The software problems at companies like Insta360 and DJI are real and structural, but they're not fundamental. This is accumulated neglect, not irreparable architectural damage. The underlying capabilities exist: these companies have working video processing pipelines, functional device communication layers, rendering engines that produce acceptable output. What they lack is the layer of polish, reliability, and developer experience that separates professional software from adequate software.

The core vision and video processing algorithms are likely already written in C or C++, and that's fine—the language isn't the problem. The issues are in the SDK layer: inconsistent API design, missing error handling, sparse documentation, and inadequate testing at the integration boundary. These are solvable with better processes, not better compilers.

What's missing is software leadership: people who understand what good looks like and have the organizational authority to make it happen. Not just technical leads, but people who can make the case to executives that software quality is a strategic priority, not a cost center. People who can recruit and retain good engineers. People who can shield their teams from the deadline pressure that produces rushed, buggy releases.

---

## The Profit Margin Trap

Here's where things get complicated, and where I have more sympathy for these companies than my frustration might suggest.

Apple can afford massive software investment because they make enormous margins on hardware and have built recurring revenue streams through services. When you buy an Insta360 X6, Insta360 is competing with DJI on price, paying for components that have gotten more expensive, and running a manufacturing operation with significant fixed costs. Insta360 itself blamed [rising memory prices and tougher competition](https://www.caixinglobal.com/2026-10-29/insta360-profit-falls-94-despite-strong-sales-growth-102498310.html) for a sharp drop in profit in 2026. Whatever the margin is on a given camera, it is under pressure, and every point of it is fought over by hardware R&D first.

Apple sells a $1,200 iPhone with 40%+ gross margins, then extracts $15/month from you for iCloud storage, then sells you Apple Music and Apple TV+ and Apple Fitness+. They have multiple revenue streams that fund software development, and their hardware margins are high enough to absorb significant R&D costs.

Insta360 mostly sells you a camera once. Maybe you buy some accessories. Maybe you upgrade in two or three years. The revenue they'll extract from you has to cover the cost of building the hardware, the software, the support infrastructure, and leave something for profit.

This creates a structural underinvestment in software even when leadership understands its importance. When the money that is left goes to the next camera, software becomes "good enough": sufficient to not actively prevent sales, but never excellent enough to be a competitive advantage.

The possible escape routes are:

**Subscription models.** GoPro has done this the longest with its GoPro Subscription, bundling cloud storage, editing tools, and camera replacement. The execution has been clumsy, and it feels like nickel-and-diming for features that should be included. But the strategic logic is sound: recurring revenue funds ongoing software development in a way that one-time hardware sales can't. Insta360 now has its own version, [Insta360+](https://www.insta360.com/blog/news/insta360-plus-cloud-service-360-storage-editing.html), with cloud backup, sharing, cloud editing, and camera replacement. So the subscription exists. What I haven't seen is evidence that it funds the developer platform.

**Ecosystem lock-in.** DJI is attempting this with the Osmo Mic integration—if you've invested in DJI audio accessories, you're more likely to buy DJI cameras. The problem is that ecosystem lock-in only works if the ecosystem is pleasant to use. If the software is painful, users will avoid going deeper into the ecosystem rather than embracing it.

**Premium pricing.** Leica charges astronomical prices for cameras and uses the margin to fund a smaller, higher-quality operation. But this only works for luxury brands with heritage. Insta360 and DJI are competing on features and value, not prestige.

**Acquisition.** When I first wrote this, I said an Apple, Google, or Adobe buying Insta360 was unlikely because of the regulatory and geopolitical barriers to a US company buying a Chinese one. That is even more true now. The acquisition that did happen went the other way. In September 2026 GoPro agreed to be [bought by Starman Optical](https://investor.gopro.com/press-releases/press-release-details/2026/GOPRO-ENTERS-INTO-DEFINITIVE-AGREEMENT-TO-MERGE-WITH-STARMAN-OPTICAL-INC-/), a US maker of optical transceivers for AI data centers. The stated plan is to use GoPro's optics and imaging patents in defense, government, robotics, and aerospace, while continuing to support the consumer cameras. The deal hasn't closed yet. The Chinese hardware industry seems to operate differently: Xiaomi was never acquired, it just kept growing. Insta360 and DJI may simply remain independent, neither acquired nor acquiring, competing in an increasingly squeezed market.

### Where I think Insta360 stands (speculation)

This part is only my understanding, pieced together from reading the news, following the product launches, and searching while I updated this post. I'm not going to go through financial statements, and the picture isn't clear. But there's enough history to speculate.

From what I've read, Insta360's sales keep growing while its profit has shrunk sharply, and the company itself points to [R&D spending, memory prices, and competition](https://www.caixinglobal.com/2026-10-29/insta360-profit-falls-94-despite-strong-sales-growth-102498310.html). Looking at the launches, it seems to be taking on DJI almost everywhere at once: 360° cameras, action cameras, gimbal cameras, webcams, drones, and its own chips.

If that's right, Insta360 is no longer the small 360° specialist, and it isn't DJI either. GoPro is the history I keep coming back to: a single-category camera brand that a larger competitor priced down, and that ended up agreeing to sell itself and pivot toward optics. I don't think Insta360 is anywhere near that. But if the price war is being paid for from the same budget that could go to software, the SDKs will keep losing.

The US may be one opening. New DJI drone models are blocked by the FCC's [Covered List](https://www.fcc.gov/covered-list-faqs-uas-and-uas-critical-components) since December 2025, and DJI [didn't launch the Osmo 360 II in the US](https://www.photoworkout.com/dji-us-availability-gap/). That doesn't help Insta360's own drone, which is also foreign-made, but it leaves DJI weaker in US camera retail. My guess is that Insta360's best long-term card isn't price. It's the AI and 3D research it has started publishing, if that ever reaches the products and the SDKs.

---

## Why Existing Open Standards (Like Open Spherical Camera) Aren't Enough for Modern 360° Cameras

Whenever developers struggle with the official SDKs, a familiar suggestion appears:
"Why don't 360 cameras just adopt an open standard like Open Spherical Camera (OSC)?"

It sounds reasonable.
In practice, OSC, originally designed by Google for consumer panoramic cameras, falls far short of what modern 360° cameras actually do.

To understand why, you have to understand how much complexity is hiding behind a single frame of 360° video.

### What a true open standard for 360° cameras would need to support

A real standard for modern 360° cameras would have to express **all the computational steps** that happen between photons hitting the sensors and a usable 360° frame emerging. That includes:

#### 1. Multi-sensor fusion

360° cameras today often have:

- dual sensors with different calibrations
- swappable lenses
- fisheye + ultrawide hybrid modes
- normal + "Me Mode" (single-lens tracking projection)
- vertical vs horizontal sensor orientations

A proper standard must describe not just "dual lens mode," but **how** those sensors fuse over time.

#### 2. Advanced stabilization pipelines

Modern stabilization isn't just "apply a gyro to the footage." It includes:

- IMU fusion (gyro + accelerometer)
- horizon lock and orientation anchoring
- motion-vector aware stabilization
- lens-specific calibration profiles
- shutter/IMU synchronization

OSC does not define any of this.

#### 3. Real-time stitching and projection choices

Stitching is no longer a static factory calibration. It now requires:

- dynamic seam adjustment
- optical flow warping
- exposure and white-balance matching
- multi-band blending
- projection mode switching (fisheye, rectilinear, equirectangular, proprietary "follow me" projections)

A 360° frame is not "just" an equirectangular output anymore.
OSC doesn't even attempt to model this complexity.

#### 4. Metadata for spatial computing and machine vision

The future of 360° cameras isn't social media. It's:

- robotics
- drones
- autonomous systems
- VR/AR spatial mapping
- embodied AI training
- large-scale scene understanding

These applications need:

- per-frame camera pose
- IMU streams with timestamps
- magnetometer data
- rolling-shutter timing offsets
- depth hints or disparity maps
- motion vectors
- stitching parameters
- lens-specific calibration profiles

To be fair, OSC can handle basic camera settings—exposure, ISO, shutter speed, white balance. These are standard camera parameters that any API can expose. The problem isn't the basic controls. It's the computational metadata that makes 360° footage useful for machine vision: the per-frame orientation, the IMU synchronization, the proprietary calibration data that lets you interpret what the pixels actually mean in 3D space. This is what OSC doesn't model, and what each manufacturer guards as proprietary.

#### 5. State & performance telemetry

Modern cameras are constrained by:

- thermal budgets
- encoder throttling
- battery limits
- SD card write bandwidth
- dynamic bitrate systems

A program needs to adapt to these states. While basic telemetry like battery level and temperature could be added to OSC (these are straightforward hardware queries), the deeper issue is the dynamic behavior: how a camera throttles encoding when it gets hot, how it adjusts bitrate based on SD card speed, how it balances capture quality against thermal headroom. These are system-level behaviors that vary by manufacturer and model, and they're not easily standardized.

### Why Open Spherical Camera falls short

Open Spherical Camera was designed in the era of the **Ricoh Theta S**, when 360° cameras were essentially:

> Two fisheye lenses + a simple blend + JPEG or MP4 output.

OSC was designed for:

- simple capture
- basic preview
- file management
- a fixed processing pipeline

Today, a 360° camera is much closer to:

> A computational imaging system with dozens of hidden layers of stitching, fusion, projection, and stabilization, almost none of which can be standardized without losing what makes each camera good.

OSC can't meaningfully describe:

- the complexity of the modern stabilization pipeline,
- how to programmatically tune stitching based on motion,
- how to expose multi-sensor metadata for robotics,
- how to access per-frame orientation and pose,
- the difference between a stabilized stream and a raw one,
- or how to safely control modes that rely on proprietary calibration models.

Insta360's own OSC implementation shows how little has moved. The 2026 docs update [added the X6](https://github.com/Insta360Develop/Insta360-Developer_Docs) to the supported camera list. The request for a live preview command, [issue #7](https://github.com/Insta360Develop/Insta360_OSC/issues/7), has been open since 2021.

### The closest thing to a standard came from Apple

The most useful step toward standard 360° metadata in the past year didn't come from a camera company. At WWDC25 Apple introduced the [Apple Projected Media Profile](https://developer.apple.com/videos/play/wwdc2025/297/) (APMP). It describes 180°, 360°, and wide-FOV video inside the standard QuickTime/MP4 container: the projection, plus lens parameters for wide-FOV footage. visionOS 26 [converts footage automatically](https://support.apple.com/en-us/125014) from cameras including the Insta360 X4 and X5 and the GoPro MAX, and Insta360 Studio can [export APMP directly](https://www.insta360.com/blog/news/new-insta360-video-workflow-apple-vision-pro.html).

APMP covers how to project and play back a frame. It doesn't carry per-frame pose, IMU streams, or stitching parameters, so it doesn't solve the machine-vision problem. But it shows how this gets done: a platform owner with leverage defines the format, and the camera companies adopt it because their customers want playback on that platform. I expect any real 360° metadata standard to arrive the same way, not from the camera makers agreeing with each other.

### The problem isn't openness. It's alignment with modern reality.

Developers don't necessarily need every algorithm to be open.
What they need is:

- predictable APIs
- consistent metadata
- per-frame sensor information
- clear behavior across camera generations
- reliable control surfaces
- meaningful error reporting
- documentation that matches reality

And above all: **determinism**.

An open standard that stops at capture/start/stop/preview/file listing simply isn't enough for what modern 360° hardware is capable of, or what developers now need from it.

### The future standard must treat 360 cameras as software-defined sensors

A real 360° camera standard must embrace the fact that these devices are no longer simple imaging tools. They are:

- pose-tracked
- IMU-synchronized
- heavily computational
- machine-vision relevant
- spatially aware
- multi-sensor fused
- thermally managed
- metadata rich

Open Spherical Camera wasn't built for this world.

The industry desperately needs a standard that **reflects what a 360° frame actually is today**: a computational product, not just a stitched JPEG sphere.

Until that happens, proprietary SDKs will continue to dominate.
And as long as those SDKs remain fragile, inconsistent, and under-resourced, the entire ecosystem: developers, researchers, robotics teams, and the companies themselves, remains boxed in by software limitations rather than hardware potential.

---

## The Strategic Threat: Missing the AI / Robotics Era

Here's the part the camera industry seems blind to:

The biggest future market for action and 360 cameras isn't social media creators. It's **machine vision**.

Robotics companies, autonomous vehicle research labs, and embodied AI startups need:

- Wide-FOV cameras
- Ruggedized sensors
- High-resolution video
- Gyro + IMU metadata
- Spatially rich datasets
- Reliable programmatic APIs
- Precise timestamps

Insta360 or DJI could be the _standard camera_ for:

- indoor robots,
- delivery bots,
- humanoid robots,
- telepresence systems,
- warehouse automation,
- agricultural robotics,
- autonomous drones.

On deployed robots, engineering teams mostly bypass these cameras and choose industrial sensors like RealSense, ZED, OAK-D, or Basler because those devices have:

- predictable APIs
- deterministic data streams
- stable firmware
- real developer support
- documentation that doesn't lie

I need to correct one thing from the first version of this post. Consumer action cameras are used in robotics research, specifically for collecting training data. The [Universal Manipulation Interface](https://arxiv.org/abs/2402.10329) (UMI) from Stanford put a GoPro on a handheld gripper. [FastUMI-100K](https://arxiv.org/abs/2510.08022), a dataset of more than 100,000 manipulation demonstrations, records its wrist images with GoPro fisheye cameras. The camera that won here is GoPro, not Insta360 or DJI. GoPro publishes an open control API, [OpenGoPro](https://github.com/gopro/OpenGoPro). That's probably not a coincidence.

The FastUMI paper is also telling in the other direction. It [replaces UMI's GoPro-based visual-inertial tracking](https://arxiv.org/abs/2510.08022) with a separate RealSense T265 and keeps the GoPro only for images. Researchers will take the pixels from a consumer camera, but they bring their own sensor when they need trustworthy pose and timing. That's the metadata gap from the standards section, showing up in a real dataset.

By treating SDKs like afterthoughts, camera companies are effectively **locking themselves out of the single biggest long-term market for cameras: AI perception systems**.

This is the tragedy: **they already have the perfect hardware for robotics**, they just don't have the software quality required to convince robotics teams to adopt it.

US politics added another barrier. On July 28, 2026, the FCC also [added foreign-produced advanced robotic devices](https://www.dlapiper.com/en/insights/publications/2026/07/fcc-adds-foreign-made-power-inverters-and-advanced-robotics) to the Covered List. That rule targets robots, not cameras, but it signals how hard it will be for a Chinese camera company to become the default sensor inside American robots.

Insta360 did branch into drones, entering direct competition with DJI. In the first version of this post I said they were targeting the enterprise market. That was wrong. The [Antigravity A1](https://www.antigravity.tech/us/drone/antigravity-a1/), from Insta360's incubated drone brand Antigravity, is a 249 g consumer drone that records 8K 360° video and flies with goggles and a motion controller. It [went on sale](https://dronexl.co/2025/12/04/antigravity-a1-launches-8k-360-drone/) in December 2025 starting at $1,599. Enterprise use came afterwards, for example Insta360's [construction monitoring work](https://www.insta360.com/blog/enterprise/insta360-antigravity-nossa360-construction-aerial-monitoring.html) with Tokyu Construction, using the same consumer drone.

So Insta360 chose to fight DJI head-on in consumer drones, the one category DJI dominates most. Apple took a similar risk with Vision Pro: a new category with no proven mass market. For camera companies, professional and industrial use is still the more defensible niche, but only if the software gets up to enterprise standards. An SDK that can't stitch the company's own drone footage is not there yet.

---

## Insta360's AI Work Is on a Separate Track

Insta360 is now doing serious AI work in public: a [research org on GitHub](https://github.com/Insta360-Research-Team) publishing panoramic depth, Gaussian splatting, and 360° generation papers, and an in-house video model, PanoMind, that edits footage on the X6. None of it reaches the SDKs. I wrote about that gap, and about the new Link SDK, in a separate post: [Insta360's AI is on a separate track from its SDKs](@/2026-11-30-insta360-ai-separate-track.md).

---

## Meanwhile, Smartphones Ate the World

While action camera companies wrestled with their SDKs, smartphones made most casual photography irrelevant.

Computational photography let phones leapfrog their physical limits:

- multi-frame HDR
- super-resolution zoom
- ML-based denoising
- semantic segmentation
- real-time scene classification
- stabilization using hardware + ML
- instant capture → edit → share workflows

A smartphone is a software-defined camera. It is built as one cohesive system.

A dedicated action cam is still treated like an appliance.

This is the existential squeeze: why fight with a clunky app when your [iPhone 18 Pro](https://www.apple.com/newsroom/2026/09/apple-debuts-iphone-18-pro-and-iphone-18-pro-max/), now with a variable-aperture main camera, gives you better image processing, instant editing, and zero-friction workflows?

---

## The Apple Inevitability

This is the elephant that hasn't entered the room yet.

Apple hasn't shipped a dedicated wearable or action camera, but the pieces are aligned:

- Neural engines optimized for image processing
- A decade of computational photography
- LiDAR for spatial sensing
- Vision Pro as a statement of spatial computing seriousness
- A format for immersive and wide-FOV video, APMP, that camera makers already export to
- Research like SHARP that turns a single photo into a 3D scene
- The most successful wearable ecosystem in human history (AirPods + Apple Watch)

When Apple eventually ships camera-enabled smart glasses or a wearable capture device, it will be deeply integrated:

- Capture
- Edit
- Sync
- Share
- Archive
- Spatial processing
- ML enhancement

All with Apple-grade UX.

They don't need to match Insta360 or DJI on specs. They just need to be _good enough_ while being dramatically better at software, flow, tooling, APIs, and ecosystem.

Apple isn't first here, though. As of November 2026 Apple still hasn't announced glasses, and [Bloomberg reports](https://www.macrumors.com/2026/11/15/apple-smart-glasses-hinge-on-siri/) they depend on Siri improvements that are running late. Meta shipped first, and in September 2026 it made its [Wearables Device Access Toolkit 1.0](https://developers.meta.com/blog/meta-connect-recap-ai-glasses/) generally available, giving iOS and Android apps camera streaming and photo capture from its glasses. That's a better third-party camera API than any action camera company offers, from a company that doesn't primarily make cameras.

Developers will flock to whichever platform offers real APIs. And the current players will be racing to define their niches before Apple and Meta erase the middle of the market.

---

## What Survival Looks Like

If Insta360, DJI, and GoPro want to stay relevant, software must become a first-class function, not an afterthought.

This means organizational change: software leadership with authority to delay hardware launches when SDKs aren't ready, competitive compensation for engineers, and metrics that reflect software quality alongside unit sales.

**Treat API contracts as commitments, not suggestions.** The pattern across these SDKs is that behavior changes silently between camera generations. Insta360's new docs now flag breaking changes, which is a start. But regressions still ship, like X6 capture callbacks returning no URL until a later release fixed it. Big organizations tend to ignore API stability because it doesn't show up in feature announcements, but it's exactly what determines whether developers can build reliably on your platform. Semantic versioning, explicit deprecation cycles, and behavioral consistency aren't glamorous, but they're what separates a platform from a product.

**Close the feedback loop with the developer ecosystem.** The GitHub issue trackers are full of detailed bug reports from developers who've done the debugging work. They've identified root causes, provided reproduction steps, and suggested fixes. These reports sit without acknowledgment, and freezing the repos didn't change that. The organizational failure isn't that bugs exist. It's that there's no visible process for triaging, prioritizing, or communicating status. Even a "won't fix" is more valuable than silence.

**Connect the AI work to the platform.** If you have a research team that can estimate depth from a single 360° frame and build Gaussian splats from panoramas, put that in the SDK. Expose pose, IMU, and calibration as stable per-frame data. That turns research papers into a reason for robotics and 3D teams to buy your camera.

**Own the niches Apple won't touch.** Apple will dominate convenience and the general consumer market. Camera companies must dominate capability: extreme durability, 360° capture, professional mounting scenarios, robotics vision systems, long-duration capture, and high-FOV sensors. This is a smaller market than "consumer photography," but it's defensible.

**Invest in developer experience as a strategic asset.** Professional users, researchers, and developers are high-margin customers who will pay for products that work reliably. But they'll only buy products they can actually integrate into their workflows. That means accurate documentation, stable APIs, and not breaking integrations with firmware updates.

---

## Where I Really Am on This

I started this essay frustrated, and I'm ending it somewhere between pragmatism and pessimism. A year later I'd add a little hope.

The hardware being built today is extraordinary. I love working with 360° footage and spatial video. But every time I interact with the SDKs or the apps, I'm reminded how much friction remains between "impressive technology" and "delightful product."

DJI has proven it can execute world-class products when it prioritizes something. Insta360's hardware innovation is real: they've repeatedly pushed their categories forward. And now Insta360 is publishing panoramic depth, Gaussian splatting, and world-generation research that points exactly where I think 360° cameras should go. The raw capability exists.

What's missing is the recognition that software isn't just a cost center—it's the difference between a tool and a platform, between something that enthusiasts tolerate and something that normal people love, between a company that gets disrupted by Apple and a company that builds a defensible business.

I don't know if that recognition will come in time. The structural pressures I've described are real, and organizational change is hard. But the technology exists to build great camera software, and the talent exists to build it if companies can attract and retain it. The question is whether hardware-first companies can evolve before software-first companies like Apple and Meta make their hardware irrelevant.
