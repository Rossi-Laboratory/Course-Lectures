/* Everything about this course. Written by new-site.mjs from course.json: change course.json and run it again. */
(typeof window === 'undefined' ? globalThis : window).Course = {
  "key": "genai-iiai30018",
  "brand": "NYCU IIAI30018",
  "defaultLang": "en",
  "name": {
    "en": "Generative AI",
    "zh": "生成式人工智慧"
  },
  "lead": {
    "en": "Notes for the graduate course IIAI30018: one page for each lecture and each assignment, with figures that run the methods in your browser.",
    "zh": "研究所課程 IIAI30018 的教材：每份講義、每份作業各有一頁，頁面中的互動圖會直接在瀏覽器裡執行所介紹的方法。"
  },
  "footer": {
    "en": "IIAI30018 Generative AI, National Yang Ming Chiao Tung University. Instructor: YuanFu Yang.",
    "zh": "IIAI30018 生成式人工智慧，國立陽明交通大學。授課教師：YuanFu Yang。"
  },
  "notice": {
    "en": "Announcements and submissions are on E3.",
    "zh": "公告與繳交方式請見 E3。"
  },
  "modules": [
    {
      "id": "foundations",
      "en": "Foundations",
      "zh": "基礎",
      "den": "What generative AI is, and the families of models behind it.",
      "dzh": "生成式 AI 是什麼，背後又有哪些模型家族。"
    },
    {
      "id": "models",
      "en": "Core Models",
      "zh": "核心模型",
      "den": "Autoencoders, adversarial networks and diffusion.",
      "dzh": "自編碼器、對抗網路與擴散模型。"
    },
    {
      "id": "space",
      "en": "3D and Multimodal",
      "zh": "三維與多模態",
      "den": "Models of three-dimensional scenes, and models that join images with language.",
      "dzh": "描述三維場景的模型，以及結合影像與語言的模型。"
    },
    {
      "id": "industry",
      "en": "Industry Applications",
      "zh": "產業應用",
      "den": "What changes when these methods have to run in a camera, a phone or a headset.",
      "dzh": "這些方法要在相機、手機與頭戴裝置上執行時，會有什麼不同。"
    }
  ],
  "chapters": [
    {
      "id": "00-course-introduction",
      "module": "foundations",
      "en": "Course Introduction",
      "zh": "課程介紹",
      "den": "What the course covers, how it is graded and how to use this site.",
      "dzh": "課程內容、評量方式，以及如何使用本網站。",
      "slides": 13
    },
    {
      "id": "01-genai-introduction",
      "module": "foundations",
      "en": "Introduction to Generative AI",
      "zh": "生成式 AI 導論",
      "den": "Generation as a function, one modality and many, prompting, and embodied AI.",
      "dzh": "把生成看成函數、單模態與多模態、提示工程，以及具身 AI。",
      "slides": 85
    },
    {
      "id": "02-generative-models",
      "module": "foundations",
      "en": "Overview of Generative Models",
      "zh": "生成模型總覽",
      "den": "How models learn a distribution: autoregressive models, VAEs, GANs and diffusion side by side.",
      "dzh": "模型如何學習分布：並排比較自迴歸模型、VAE、GAN 與擴散模型。",
      "slides": 44
    },
    {
      "id": "03-autoencoder",
      "module": "models",
      "en": "Autoencoders and VAEs",
      "zh": "自編碼器與 VAE",
      "den": "From compressing data to sampling from a learned latent distribution.",
      "dzh": "從壓縮資料，到從學得的潛在分布中取樣。",
      "slides": 72
    },
    {
      "id": "04-gan-principles",
      "module": "models",
      "en": "GANs: Principles",
      "zh": "GAN 的原理",
      "den": "The two-player game, why training fails, and the divergences that repair it.",
      "dzh": "雙人賽局、訓練為何失敗，以及用來改善的各種散度。",
      "slides": 94
    },
    {
      "id": "05-gan-applications",
      "module": "models",
      "en": "GANs: Applications",
      "zh": "GAN 的應用",
      "den": "Conditional generation, image translation with and without pairs, and further extensions.",
      "dzh": "條件式生成、有配對與無配對的影像轉換，以及其他延伸。",
      "slides": 66
    },
    {
      "id": "06-diffusion-models",
      "module": "models",
      "en": "Diffusion Models",
      "zh": "擴散模型",
      "den": "DDPM, guidance, DDIM, latent diffusion and faster sampling.",
      "dzh": "DDPM、引導、DDIM、潛在擴散與加速取樣。",
      "slides": 110
    },
    {
      "id": "07-3d-vision",
      "module": "space",
      "en": "3D Vision",
      "zh": "三維視覺",
      "den": "Depth maps, voxels, point clouds, meshes, implicit surfaces, NeRF and Gaussian Splatting.",
      "dzh": "深度圖、體素、點雲、網格、隱式曲面、NeRF 與 Gaussian Splatting。",
      "slides": 110
    },
    {
      "id": "08-industry-intelligence",
      "module": "industry",
      "en": "Generative AI in Industry",
      "zh": "產業中的生成式 AI",
      "den": "Why models move from the cloud to the device, and what limits them there.",
      "dzh": "模型為何從雲端走向裝置端，在裝置上又受到哪些限制。",
      "slides": 44
    },
    {
      "id": "09-3d-visual-effects",
      "module": "industry",
      "en": "3D Visual Effects",
      "zh": "三維視覺效果",
      "den": "Stereo depth, moving the camera after the shot, neural rendering and headsets.",
      "dzh": "立體深度、拍攝後移動相機、神經渲染與頭戴裝置。",
      "slides": 78
    },
    {
      "id": "10-computational-photography",
      "module": "industry",
      "en": "Computational Photography",
      "zh": "計算攝影",
      "den": "From photons to pixels, and what changes when a model fills in the detail.",
      "dzh": "從光子到像素，以及由模型補上細節時會發生什麼改變。",
      "slides": 58
    },
    {
      "id": "11-vlm-lmm",
      "module": "space",
      "en": "Vision-Language and Multimodal Models",
      "zh": "視覺語言與多模態模型",
      "den": "Combining images and text in one model.",
      "dzh": "在同一個模型中結合影像與文字。",
      "slides": 60
    }
  ],
  "assignments": [
    {
      "id": "hw1",
      "module": "models",
      "en": "Autoencoder and VAE",
      "zh": "自編碼器與 VAE",
      "chapters": [
        "03-autoencoder"
      ],
      "weeks": [
        3,
        5
      ]
    },
    {
      "id": "hw2",
      "module": "models",
      "en": "Pix2Pix",
      "zh": "Pix2Pix",
      "chapters": [
        "04-gan-principles",
        "05-gan-applications"
      ],
      "weeks": [
        6,
        8
      ]
    },
    {
      "id": "hw3",
      "module": "models",
      "en": "Fine-tuning Stable Diffusion with LoRA",
      "zh": "以 LoRA 微調 Stable Diffusion",
      "chapters": [
        "06-diffusion-models"
      ],
      "weeks": [
        9,
        11
      ]
    }
  ],
  "macros": {
    "\\KL": "D_{\\mathrm{KL}}",
    "\\E": "\\mathbb{E}",
    "\\N": "\\mathcal{N}",
    "\\ab": "\\bar{\\alpha}"
  },
  "allowTerms": []
};
