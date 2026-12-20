---
title: "Analogmind"
published: true
date: "20 Dec 2026"
tags: ["Startup", "Research", "Robotics"]
star: "small"   # big = newest / tier-1 star, lesson = blue star, small = small white star
excerpt: "How we taught a robot to navigate by predicting its next move, and why we put our second startup on hold."
connected: [analog]
---

Two months after wrapping up [NavigoLearn](/blog/navigolearn/), someone we had met through the project expressed interest in automating warehouse operations with robots and was willing to invest in the idea. The investment eventually amounted to around $20,000, and so began our second startup, Analogmind.

My focus was developing a vision-based navigation system. The idea was to teach a neural network a representation of the environment in which the distance between two points reflected the distance a robot would actually have to travel between them.

![A simulated living room and a plot of the robot’s estimated distance to a destination at different points in the room.](/images/analogmind/room-and-map.svg "The simulated room and its learned representation. Lower dots indicate a shorter route to the goal.")

Given a destination, the robot would predict the outcome of several possible movements and choose the one that brought it closest to its target. Essentially, gradient descent in a learned representation of the environment.

Looking back, I had independently arrived at a primitive form of a world model, without being familiar with the research in the field at the time.

![Two simulated routes. The path on the right zigzags near the target as the robot corrects for steering errors.](/images/analogmind/trajectories.svg "One run without added noise (left) and another with steering noise (right). Blue marks the start, red the target and green where the robot stopped.")

We achieved promising results in simulation and built a small physical prototype. However, deploying a functional warehouse robot required considerably more capital and engineering resources. As the priorities of our investor and prospective client shifted, we eventually decided to put the project on hold.

In retrospect, we spent most of our time building in isolation. We never developed a solid customer base, established relationships with other investors or gained a sufficiently deep understanding of existing research, available hardware and alternative approaches to the problem.

[Read the technical paper — Neuronav ↗](/papers/neuronav.pdf)
