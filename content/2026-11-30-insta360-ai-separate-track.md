+++
title = "Insta360's AI is on a separate track from its SDKs"
description = "Insta360 now publishes panoramic depth, Gaussian splatting and world-generation research and ships an in-house video model on the X6, but none of it reaches the SDKs developers use. A look at that gap, at the new Link SDK, and at how DJI and GoPro handle AI."
date = 2026-11-30T00:00:00+08:00
tags = ["cameras", "software", "SDK", "360 cameras", "Insta360", "DJI", "GoPro", "AI", "3D reconstruction", "gaussian splatting", "world models", "robotics"]
+++

Last December I wrote about [the camera industry's software problem](@/2025-12-07-camera-industry-software-problem.md): Insta360 and DJI make excellent hardware and ship fragile, under-supported SDKs. Since then, Insta360 has done a lot of AI research work in public, on panoramic depth, 3D reconstruction, Gaussian splatting and 360° generation. That work seems to run on a separate track from its product development. The X6 ships an in-house AI editing model, but I found nothing connecting it to the published research, and none of the research shows up in the SDKs.

This post covers what Insta360's research team publishes, what AI actually ships in the cameras, what developers get from either, and one SDK that does look different: the new Link SDK for Insta360's webcams. I also look at how DJI and GoPro approach the same question.

---

## The research org

Insta360 runs a second GitHub organization, [Insta360-Research-Team](https://github.com/Insta360-Research-Team), separate from [Insta360Develop](https://github.com/Insta360Develop), where the SDKs live. The research org was created in December 2024. It has 17 public repositories, and apart from one older stereo-matching repo they were all created between September 2025 and July 2026. Most are code releases for papers, and nearly all of them are about panoramic images and 3D:

- [Depth Any Panoramas](https://arxiv.org/abs/2512.16913) (DAP) is a foundation model for estimating depth from a single 360° image. The repo lists it as CVPR 2026.
- [UniSHARP](https://arxiv.org/abs/2606.07514) extends Apple's [SHARP](https://arxiv.org/abs/2512.10685), which predicts a 3D Gaussian splat from one photo in under a second, to fisheye and 360° input.
- [GGPS](https://arxiv.org/abs/2607.08769) reconstructs large outdoor scenes as Gaussian splats from 360° captures, and introduces a panoramic outdoor benchmark. The repo also ships a free, watermarked Unreal Engine 5.8 plugin called Insta360 Sim WeReal that renders Gaussian splat `.ply` files.
- [DDGS](https://github.com/Insta360-Research-Team/DDGS) is Gaussian splatting from sparse views.
- [DiT360](https://arxiv.org/abs/2510.11712), [PanoWorld](https://arxiv.org/abs/2607.09661) and [Canvas360](https://arxiv.org/abs/2607.08765) generate 360° images. PanoWorld builds on Alibaba's open Wan2.2 video model, and Canvas360 on FLUX.1.
- [AirSim360](https://arxiv.org/abs/2512.02009) is a panoramic simulator for drones, also listed as CVPR 2026, and [Fly360](https://arxiv.org/abs/2603.06573) does omnidirectional obstacle avoidance for drones.
- A [survey of panoramic vision](https://arxiv.org/abs/2509.04444) covers more than 300 papers.

The most-starred repos are DAP (380 stars), UniSHARP (355), the survey (345), DiT360 (299) and AirSim360 (240). Weights, datasets and demos are on a [Hugging Face org](https://huggingface.co/Insta360-Research) with five models, four datasets and three Spaces. Several papers are co-authored with universities, and Insta360 runs a joint [Panoramic Intelligence and Perception Lab](http://www.pipl-lab.com/hire.html) with Wuhan University that recruits for "panorama × multimodal × robotics."

The hiring points the same way. An August 2026 internship posting asks for experience with [VLMs, VLA models, world models and reinforcement learning](https://jinliqiuzhi.com/jobs/565355). The announcement for the team's survey says it is hiring for [world models, multimodal large models and generative models](https://www.aitntnews.com/newDetail.html?newId=18776).

The drone papers line up with the products. Insta360 incubated the [Antigravity A1](https://www.antigravity.tech/us/drone/antigravity-a1/), a 360° consumer drone, and AirSim360 and Fly360 are research on how a drone should see and fly with a 360° camera.

Licensing is uneven. RomniStereo, DiT360 and Canvas360 are MIT, and PanoWorld is Apache-2.0. DAP, UniSHARP and GGPS use a custom license, and DDGS, AirSim360, Fly360 and several others have no license file. Without a license you can read the code but you may not have the right to build on it.

---

## What ships in the camera

On the product side, the X6 launched in August 2026 with [Insta360 PanoMind](https://www.insta360.com/blog/insta360-x6-ai-editing.html), which Insta360 describes as an in-house multimodal model for 360° video. According to Insta360, it was trained on more than 10,000 hours of footage across 30-plus scenarios, and it reads video, audio and camera motion together. It does three things: it finds highlight moments, it decides where a virtual camera should point inside the 360° sphere, and it picks which moments belong in a finished edit.

PanoMind powers three features. AI Director edits recent footage on the camera itself while it charges and pushes the result to the app. The [X6 manual](https://wassets.insta360.com/common/d49ac4d4dc654d7dad717b8bb4b848a8/X6%20User%20Manual.pdf) says this analysis runs locally and footage isn't uploaded. Auto Edit 2.0 builds an edit from selected clips in the app. Moments Pro is a cloud tool where you choose a subject, mood and style. Engadget's [review](https://www.engadget.com/2234775/insta360-x6-review/) called the results "good starting points."

That's a real use of a video model. It's scene understanding pointed at editing, running on the camera's own chips. It also tells me Insta360 can now train multimodal models in-house.

---

## What developers get

None of this reaches developers.

The new [developer docs](https://github.com/Insta360Develop/Insta360-Developer_Docs) don't mention PanoMind. The camera SDKs have no API for highlight detection, depth, pose or 3D output. The only "AI" in the SDKs is image processing. The desktop Media SDK has an AI stitching mode, AI denoising and ColorPlus, all driven by model files you point the SDK at. In the legacy Android SDK, PureShot export needs model files that, according to the docs, you request from Insta360 support.

There is some progress on the raw data that AI work needs. The rewritten Android SDK V2 exposes per-frame gyroscope data from media files. The desktop Media SDK 3.1.5 added a [file-trailer parser](https://insta360develop.github.io/Insta360-Developer_Docs/en/x/desktop/changelog) that extracts IMU data and exposure time. That's the input a depth or Gaussian splatting pipeline wants. But the SDK hands you raw data, and the research code expects equirectangular frames, so you still glue the two together yourself. The desktop Media SDK only runs on Windows and Ubuntu x64, needs a discrete GPU and CUDA, and has no macOS build, so even that glue doesn't run on a Mac.

So I think Insta360 is spending on AI along two tracks, and neither goes through the legacy software:

1. A research team that publishes panoramic depth, Gaussian splatting, generation and drone papers in the open, with code and weights.
2. A consumer editing model that lives in the camera and the app.

The SDKs, the desktop tools and the issue trackers are a third world that neither track has reached. A robotics team that wants depth from an X6 recording, or a Gaussian splat from a walk-through, has to apply for SDK access, extract frames with an SDK that may not support its platform, then run research code that may not be licensed for its use.

I couldn't find anything public that links PanoMind to the research team's papers. They may share people or models, but from the outside they look like separate efforts.

---

## The Link SDK is a different kind of SDK

The one Insta360 SDK that looks different is the [Link-SDK](https://github.com/Insta360Develop/Link-SDK), published in August 2026 for the Link webcams: Link, Link 2, Link 2C, Link 2 Pro and Link 2C Pro.

**What's in the repo.** The repo was created on August 27, 2026. It has nine commits, all from one maintainer account, and the last one is from September 8. Most commits are web uploads ("Add files via upload"). The repo contains prebuilt binaries, C++ headers and a small CMake test program for each platform:

- Windows, 32-bit and 64-bit (`UVCCamera.dll`)
- macOS, as a universal library for Intel and Apple silicon (`libUVCCamera.dylib`)
- Linux x86-64 (`libUVCCamera.so`), documented for Ubuntu 22.04

The README only points to the [documentation site](https://github.com/Insta360Develop/Insta360-Developer_Docs). There's no license file and no source code for the library, and there are no GitHub releases.

**What the API does.** The Link cameras are standard USB webcams (UVC), so they already work with any video app without the SDK. The SDK adds control. It has two C++ classes. `UVCCameraController` wraps standard UVC controls: pan, tilt, roll, zoom, focus, exposure, white balance and the rest. `UVCCameraExtendController` covers Insta360's own extensions: AI subject tracking and tracking speed, framing styles, gesture control, presets, privacy mode, audio pickup modes, and firmware updates. There's also a hot-plug watcher, which only works on macOS. Firmware updates don't work on Linux, and on Windows they need the libusbK driver. I found no API for receiving video frames. Video comes through the operating system's normal webcam path.

The public header also shows how it was put together. 315 of its 894 lines contain Chinese comments, and it exposes functions the docs don't mention, such as setting the serial number, setting a public key, setting an audio device license, and running factory "aging" tests. It looks like an internal header published as-is.

**Support so far.** The repo has one issue. It asks for ARM64 support for a Raspberry Pi 5 and got a reply from another user, who posted a Python script they say ChatGPT wrote by reverse-engineering the x86 library. Insta360 hasn't replied.

### How it differs from the 360° camera SDKs

| | Link SDK | 360° camera SDKs (iOS, Android, desktop) |
|---|---|---|
| Cameras | Link webcams | X series on iOS and desktop; X, ACE and GO on Android |
| Access | Binaries on public GitHub, no form | [Application form](https://www.insta360.com/sdk/apply); Android also needs credentials for Insta360's Maven repository |
| Transport | Standard UVC over USB plus vendor extensions | Insta360's own protocol over Wi-Fi or Bluetooth on mobile, USB only on desktop |
| Video | The OS delivers it as a webcam | The SDK provides preview streams and files you must stitch with the Media SDK |
| Media processing | None | Stitching, export, stabilization and color through the Media SDK |
| Platforms | Windows, macOS, Linux x86-64 | iOS, Android, Windows and Linux; no macOS on desktop, and the desktop Media SDK is x64 only with a discrete GPU |
| Language | C++ | Objective-C on iOS, Kotlin and Java on Android, C++ on desktop |

The Link SDK is simpler because the problem is simpler. A webcam already speaks a standard protocol, so the SDK only has to send extension commands. There's no proprietary transport, no file format and no stitching. Insta360 could publish it openly and support macOS because there's very little in it. The 360° SDKs have to cover a proprietary connection stack and a GPU stitching pipeline for every camera generation, and that's where the bugs I wrote about live.

That makes the Link SDK a useful hint about what works. When Insta360 builds on a standard (UVC) and keeps its SDK to a thin layer on top, it ships something public, cross-platform and easy to try. The equivalent for 360° cameras would be a standard way to get frames, pose and calibration out of the camera, with Insta360's own extensions on top. That's the open standard I argued for in the first post. The Link SDK shows the support model hasn't changed, though. It is one maintainer, web uploads, and no replies on the issue tracker.

---

## How DJI and GoPro approach AI

DJI keeps AI inside its own apps. The Osmo 360 II gets [subject tracking, one-tap highlight edits and AI frame interpolation](https://basic-tutorials.com/reviews/gadget-reviews/dji-osmo-360-ii-review/) in DJI Mimo and DJI Studio, and a DaVinci Resolve plugin for 360° footage exported from Studio. There's no SDK for the camera. DJI support told a developer there are ["currently no plans for OSMO 360 to support SDK"](https://github.com/dji-sdk/Mobile-SDK-Android-V5/issues/619). I couldn't find a public DJI research org comparable to Insta360's. Developers who want to talk to DJI's handheld cameras rely on community projects like [osmosis](https://github.com/KonradIT/osmosis), which reverse-engineered DJI's protocol.

GoPro took a third path: it sells the footage. Subscribers can [opt in](https://gopro.com/en/us/news/ai-training-program) to have their cloud videos licensed to third-party AI developers, and GoPro reported [$2 million of revenue from that program](https://investor.gopro.com/press-releases/press-release-details/2026/GoPro-Announces-Second-Quarter-Results/default.aspx) in Q2 2026. GoPro also publishes an open control API, [OpenGoPro](https://github.com/gopro/OpenGoPro), and GoPro cameras are the wrist camera in robot-learning setups like [UMI](https://arxiv.org/abs/2402.10329) and the [FastUMI-100K](https://arxiv.org/abs/2510.08022) dataset. Of the three, GoPro is the only one treating its users' video as data for AI. DJI and Insta360 use AI as an editing feature.

---

## Why 360° capture matters for AI

Gaussian splatting started as a way to [render a scene from many photos](https://arxiv.org/abs/2308.04079). Models like Apple's SHARP and [VGGT](https://arxiv.org/abs/2503.11651) now predict 3D structure directly from one or a few images. World models and simulation need large amounts of real, spatially consistent video. VLMs are being asked to reason about 3D space. All of these benefit from wide-FOV video with accurate pose, IMU and calibration.

A 360° camera captures the whole scene at once. That's why Insta360's own researchers built a panoramic depth model, a panoramic Gaussian splatting method and a panoramic drone simulator. The FastUMI-100K paper shows the other side. Its authors keep GoPro cameras for the images but [replace GoPro-based visual-inertial tracking](https://arxiv.org/abs/2510.08022) with a separate RealSense tracking camera. Researchers will take the pixels from a consumer camera, and then add their own sensor when they need pose they can trust.

So the gap is this. Insta360 makes the camera that captures the whole scene, and its research team publishes the models that turn a 360° capture into depth, Gaussian splats and simulated views. But a developer can't go from one to the other through Insta360's software. The SDKs don't provide documented pose and calibration with each frame, don't run the research models, and the desktop Media SDK doesn't run on macOS. The company that makes it easy to go from a 360° capture to a depth map, a Gaussian splat or a training dataset, through a stable API, will own that use. Closing the gap would take:

- per-frame pose, IMU and calibration as stable, documented SDK output
- the research models (depth, splats) callable from the SDK, or at least licensed so developers can ship them
- an SDK that runs where researchers work, including macOS and Linux ARM64
- someone answering the issue tracker

The Link SDK shows Insta360 can publish an SDK openly when the scope is small. The research org shows it can do strong panoramic AI research. If the next SDK release joined the two, I'd have to rewrite the original post again, and I'd be glad to.
