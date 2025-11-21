import {
  Vector3,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  LinearSRGBColorSpace,
  SRGBColorSpace,
  DoubleSide,
  ShaderMaterial,
  CanvasTexture,
  TextureLoader,
  Color,
} from "three";

import Experience from "./Experience.js";
import gsap from "gsap";
import { dappsData } from "../apps.js";

import fragmentShader from "./shaders/painting/fragment.glsl";
import vertexShader from "./shaders/painting/vertex.glsl";

export default class Paintings {
  constructor() {
    this.experience = new Experience();
    this.resources = this.experience.resources;
    this.debug = this.experience.debug;
    this.scene = this.experience.scene;
    this.trophy = this.experience.world.trophy;
    this.time = this.experience.time;
    this.camera = this.experience.camera;
    this.renderer = this.experience.renderer.instance;
    
    this.paintingLocations = [
      {
        position: new Vector3(-6.20168, 0, -6.21881),
        angleY: 0,
      },
      {
        position: new Vector3(2.16266, 0, -6.21881),
        angleY: 0,
      },
      {
        position: new Vector3(5.13627, 0, 3.25635),
        angleY: (Math.PI / 2) * 3,
      },
      {
        position: new Vector3(5.13627, 0, -3.48019),
        angleY: (Math.PI / 2) * 3,
      },
      {
        position: new Vector3(-9.11274, 0, 3.25635),
        angleY: Math.PI / 2,
      },
      {
        position: new Vector3(-9.11274, 0, -3.48019),
        angleY: Math.PI / 2,
      },
    ];
    
    const maxItems = 360;
    this.mainPaintingArray = dappsData.slice(0, maxItems).map((dapp) => ({
      id: dapp.id,
      name: dapp.name,
      description: dapp.description,
      logo: dapp.logo,
      banner: dapp.banner,
      url: dapp.url,
      twitter: dapp.twitter,
      category: dapp.category,
      tags: dapp.tags,
        seen: false,
    }));

    // Texture loader için
    this.textureLoader = new TextureLoader();
    this.loadedTextures = {}; // Cache için

    this.trophyAllSeen = false;
    this.transition = false;
    this.currentIndex = 0;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    
    // Tablo sayfalama için state
    this.boardPages = {}; // Her kategori için mevcut sayfa index'i
    this.boardData = {}; // Her kategori için tablo verileri

    this.initTexturePaintings();
    this.setAllPaintingGrids();
    this.setMainPainting();
  }

  initTexturePaintings() {
    // URL'den texture yükleme işlemi setAllPaintingGrids içinde yapılacak
    // Bu metod artık kullanılmıyor ama eski kodla uyumluluk için bırakıldı
  }

  /**
   * URL'den texture yükler (cache ile)
   */
  loadTextureFromURL(url, callback) {
    try {
      // URL kontrolü
      if (!url || typeof url !== 'string') {
        console.warn("Geçersiz texture URL:", url);
        if (callback) callback(null);
        return;
      }

      // Cache kontrolü
      if (this.loadedTextures[url]) {
        if (callback) callback(this.loadedTextures[url]);
        return;
      }

      // Texture loader'ı try-catch ile sarmala
      try {
        this.textureLoader.load(
          url,
          (texture) => {
            try {
              if (texture) {
                texture.colorSpace = SRGBColorSpace;
                texture.anisotropy = this.maxAnisotropy;
                texture.needsUpdate = true;
                this.loadedTextures[url] = texture;
                if (callback) callback(texture);
              } else {
                console.warn("Texture yüklendi ama null:", url);
                if (callback) callback(null);
              }
            } catch (err) {
              console.error("Texture işleme hatası:", url, err);
              if (callback) callback(null);
            }
          },
          undefined,
          (error) => {
            // Hata durumunda sessizce devam et (403, 404, CORS vb.)
            console.warn("Texture yüklenemedi (devam ediliyor):", url, error?.message || error);
            if (callback) callback(null);
          }
        );
      } catch (loaderError) {
        console.error("Texture loader hatası:", url, loaderError);
        if (callback) callback(null);
      }
    } catch (error) {
      // Genel hata yakalama
      console.error("loadTextureFromURL genel hatası:", url, error);
      if (callback) callback(null);
    }
  }

  initTextureNote(textureNote) {
    textureNote.colorSpace = "srgb";
    textureNote.anisotropy = this.maxAnisotropy;
    textureNote.needsUpdate = true;
  }

  /**
   * Canvas kullanarak text texture oluşturur
   * @param {string} text - Gösterilecek text
   * @param {object} options - Text ayarları (fontSize, fontFamily, color, bgColor, width, height)
   * @returns {CanvasTexture} Text texture
   */
  createTextTexture(text, options = {}) {
    const {
      fontSize = 128,
      fontFamily = "Arial, sans-serif",
      color = "#ffffff",
      bgColor = "rgba(0, 0, 0, 0.7)", // Yarı saydam siyah arka plan
      width = null, // null ise otomatik hesaplanır
      height = 128,
      padding = 20,
      wordWrap = false, // Word wrap aktif mi?
      maxWidth = null, // Word wrap için maksimum genişlik
      letterSpacing = 0, // Harf aralığı (piksel cinsinden)
      strokeColor = null, // Stroke rengi (null ise stroke yok)
      strokeWidth = 0, // Stroke kalınlığı
    } = options;

    // Canvas oluştur
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    
    // Text ayarları
    context.font = `bold ${fontSize}px ${fontFamily}`;
    context.fillStyle = color;
    context.textAlign = "left";
    context.textBaseline = "top";

    let canvasWidth, canvasHeight;
    let lines = [];

    if (wordWrap && (maxWidth || width)) {
      // Word wrap ile text'i satırlara böl
      const maxLineWidth = maxWidth || (width - padding * 2);
      const words = text.split(' ');
      let currentLine = '';

      words.forEach((word) => {
        const testLine = currentLine + (currentLine ? ' ' : '') + word;
        const metrics = context.measureText(testLine);
        const testWidth = metrics.width;

        if (testWidth > maxLineWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      });
      if (currentLine) {
        lines.push(currentLine);
      }

      // Canvas boyutlarını hesapla
      const lineHeight = fontSize * 1.2;
      const totalTextHeight = lines.length * lineHeight;
      canvasWidth = width || maxWidth + padding * 2;
      canvasHeight = height || totalTextHeight + padding * 2;
    } else {
      // Tek satır text
      const textMetrics = context.measureText(text);
      const textWidth = textMetrics.width;
      canvasWidth = width || Math.max(256, textWidth + padding * 2);
      canvasHeight = height;
      lines = [text];
    }
    
    // Eğer padding 0 ise ve width/height belirtilmişse, text'i merkeze hizala
    const centerText = padding === 0 && width && height;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Arka plan
    if (bgColor) {
      context.fillStyle = bgColor;
      context.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // Text ayarlarını tekrar yap (canvas resize sonrası)
    context.font = `bold ${fontSize}px ${fontFamily}`;
    context.fillStyle = color;
    context.textAlign = "left";
    context.textBaseline = "top";

    // Text shadow efekti ekle (daha şık görünüm için) - sadece fill için
    const hasShadow = !strokeColor || strokeWidth === 0; // Stroke varsa shadow yok
    if (hasShadow) {
      context.shadowColor = "rgba(0, 0, 0, 0.6)";
      context.shadowBlur = 10;
      context.shadowOffsetX = 3;
      context.shadowOffsetY = 3;
    }

    // Text'i çiz (word wrap varsa satır satır)
    const lineHeight = fontSize * 1.35; // Biraz daha fazla satır aralığı (daha okunabilir)
    const startY = padding;
    const startX = padding;

    // Stroke ayarları
    if (strokeColor && strokeWidth > 0) {
      context.strokeStyle = strokeColor;
      context.lineWidth = strokeWidth;
      context.lineJoin = "round";
      context.lineCap = "round";
      // Stroke çizilirken shadow'u kapat
      context.shadowColor = "transparent";
      context.shadowBlur = 0;
      context.shadowOffsetX = 0;
      context.shadowOffsetY = 0;
    }

    // Letter spacing uygula ve merkeze hizala (eğer padding 0 ise)
    if (centerText) {
      // Text'i merkeze hizala
      lines.forEach((line, index) => {
        const textMetrics = context.measureText(line);
        const textWidth = textMetrics.width;
        const x = (canvasWidth - textWidth) / 2; // Yatay merkez
        const y = (canvasHeight - lines.length * lineHeight) / 2 + index * lineHeight; // Dikey merkez
        
        // Önce stroke çiz (eğer varsa)
        if (strokeColor && strokeWidth > 0) {
          context.strokeText(line, x, y);
        }
        // Sonra fill çiz (shadow varsa tekrar aç)
        if (hasShadow) {
          context.shadowColor = "rgba(0, 0, 0, 0.6)";
          context.shadowBlur = 10;
          context.shadowOffsetX = 3;
          context.shadowOffsetY = 3;
        }
        context.fillText(line, x, y);
      });
    } else if (letterSpacing > 0) {
      lines.forEach((line, index) => {
        const y = startY + index * lineHeight;
        let x = startX;
        // Her karakteri ayrı ayrı çiz (letter spacing için)
        for (let i = 0; i < line.length; i++) {
          // Önce stroke çiz (eğer varsa)
          if (strokeColor && strokeWidth > 0) {
            context.strokeText(line[i], x, y);
          }
          // Sonra fill çiz (shadow varsa tekrar aç)
          if (hasShadow) {
            context.shadowColor = "rgba(0, 0, 0, 0.6)";
            context.shadowBlur = 10;
            context.shadowOffsetX = 3;
            context.shadowOffsetY = 3;
          }
          context.fillText(line[i], x, y);
          const metrics = context.measureText(line[i]);
          x += metrics.width + letterSpacing;
        }
      });
    } else {
      // Normal çizim (letter spacing yoksa)
      lines.forEach((line, index) => {
        const y = startY + index * lineHeight;
        // Önce stroke çiz (eğer varsa)
        if (strokeColor && strokeWidth > 0) {
          context.strokeText(line, startX, y);
        }
        // Sonra fill çiz (shadow varsa tekrar aç)
        if (hasShadow) {
          context.shadowColor = "rgba(0, 0, 0, 0.6)";
          context.shadowBlur = 10;
          context.shadowOffsetX = 3;
          context.shadowOffsetY = 3;
        }
        context.fillText(line, startX, y);
      });
    }

    // Texture oluştur
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;

    return texture;
  }

  /**
   * Bir tablonun üzerine text label ekler
   * @param {Mesh} paintingMesh - Tablo mesh'i
   * @param {string} text - Gösterilecek text
   * @param {object} options - Text ve pozisyon ayarları
   */
  addTextLabel(paintingMesh, text, options = {}) {
    const {
      offsetY = 0.3, // Tablonun üstünden ne kadar yukarıda
      scale = 0.15, // Text'in boyutu
      ...textOptions
    } = options;

    // Text texture oluştur (width dinamik hesaplanacak)
    const textTexture = this.createTextTexture(text, {
      ...textOptions,
      width: null, // null ise otomatik hesaplanır
    });

    // Texture'ın gerçek boyutlarını al
    const textureWidth = textTexture.image.width;
    const textureHeight = textTexture.image.height;
    
    // Aspect ratio'yu koruyarak geometry oluştur
    const aspectRatio = textureWidth / textureHeight;
    const baseHeight = 0.5;
    const baseWidth = baseHeight * aspectRatio;
    
    // Text plane oluştur (aspect ratio korunarak)
    const textGeometry = new PlaneGeometry(baseWidth, baseHeight);
    const textMaterial = new MeshBasicMaterial({
      map: textTexture,
      transparent: true,
      side: DoubleSide,
    });
    const textMesh = new Mesh(textGeometry, textMaterial);

    // Text'i tablonun üstüne yerleştir
    // Tablonun lokal koordinat sisteminde üstüne yerleştir
    textMesh.position.set(0, offsetY, 0.02); // Biraz öne al (z-fighting'i önlemek için)
    textMesh.scale.set(scale, scale, 1);

    // Tabloya ekle (parent-child ilişkisi)
    paintingMesh.add(textMesh);

    return textMesh;
  }

  setAllPaintingGrids() {
    // Tags'lere göre gruplama
    const tagPriority = [
      "Gaming",
      "DeFi",
      "NFT",
      "AI",
      "Dev Tooling",
      "Social",
      "Wallet",
      "RWA",
      "Payments",
      "Gaming Infra",
      "Other Apps",
      "Other Infra",
      "Analytics",
      "Oracle",
      "RPC",
      "Indexer",
      "Identity",
      "Privacy",
      "Zero-Knowledge",
      "Account Abstraction",
      "Cross-Chain",
      "Governance",
      "Stablecoin",
      "DePIN",
      "Betting",
      "Prediction Market",
      "Onramp",
    ];

    // Tags'lere göre gruplama yap
    const groupedByTag = {};
    
    this.mainPaintingArray.forEach((dapp) => {
      if (!dapp.tags || dapp.tags.length === 0) {
        // Tag yoksa "Other" kategorisine ekle
        if (!groupedByTag["Other"]) {
          groupedByTag["Other"] = [];
        }
        groupedByTag["Other"].push(dapp);
        return;
      }

      // Dapp'in ilk tag'ini bul (priority'ye göre)
      let assignedTag = null;
      for (const priorityTag of tagPriority) {
        if (dapp.tags.includes(priorityTag)) {
          assignedTag = priorityTag;
          break;
        }
      }

      // Priority'de yoksa ilk tag'ini kullan
      if (!assignedTag) {
        assignedTag = dapp.tags[0];
      }

      if (!groupedByTag[assignedTag]) {
        groupedByTag[assignedTag] = [];
      }
      groupedByTag[assignedTag].push(dapp);
    });

    // Tag'leri priority sırasına göre sırala
    let sortedTags = [];
    tagPriority.forEach((tag) => {
      if (groupedByTag[tag] && groupedByTag[tag].length > 0) {
        sortedTags.push(tag);
      }
    });
    
    // Priority'de olmayan tag'leri de ekle
    Object.keys(groupedByTag).forEach((tag) => {
      if (!sortedTags.includes(tag)) {
        sortedTags.push(tag);
      }
    });

    // AI ve Social'ı birleştir
    if (groupedByTag["AI"] && groupedByTag["Social"]) {
      const combinedPaintings = [...groupedByTag["AI"], ...groupedByTag["Social"]];
      groupedByTag["AI + Social"] = combinedPaintings;
      // Orijinal kategorileri listeden çıkar
      sortedTags = sortedTags.filter(tag => tag !== "AI" && tag !== "Social");
      // Birleştirilmiş kategoriyi AI'nın olduğu yere ekle
      const aiIndex = tagPriority.indexOf("AI");
      if (aiIndex !== -1) {
        sortedTags.splice(aiIndex, 0, "AI + Social");
      } else {
        sortedTags.unshift("AI + Social");
      }
    }

    // Betting ve NFT'yi birleştir
    // Doğrudan mainPaintingArray'den Betting veya NFT tag'ine sahip tüm projeleri al
    const bettingOrNftPaintings = this.mainPaintingArray.filter(dapp => {
      if (!dapp.tags || dapp.tags.length === 0) return false;
      return dapp.tags.includes("Betting") || dapp.tags.includes("NFT");
    });
    
    if (bettingOrNftPaintings.length > 0) {
      // Duplicate'leri kaldır (id'ye göre)
      const seenIds = new Set();
      const combinedPaintings = bettingOrNftPaintings.filter(d => {
        if (seenIds.has(d.id)) {
          return false;
        }
        seenIds.add(d.id);
        return true;
      });
      
      groupedByTag["Betting + NFT"] = combinedPaintings;
      // Orijinal kategorileri listeden çıkar
      sortedTags = sortedTags.filter(tag => tag !== "Betting" && tag !== "NFT");
      // Birleştirilmiş kategoriyi NFT'nin olduğu yere ekle
      const nftIndex = tagPriority.indexOf("NFT");
      if (nftIndex !== -1) {
        sortedTags.splice(nftIndex, 0, "Betting + NFT");
      } else {
        sortedTags.push("Betting + NFT");
      }
    }

    // **DEĞİŞİKLİK 2: Grid Ayarlarının Güncellenmesi**
    const gridColumns = 7; // Her panoda 7 sütun
    const gridRows = 4;    // Her panoda 4 satır
    const imagesPerBoard = gridColumns * gridRows; // Her panoya 28 resim
    
    // Her kategori için ayrı tablo oluştur (birleştirme yok)
    const boardConfigs = [];
    
    sortedTags.forEach((tag) => {
      const count = groupedByTag[tag].length;
      if (count >= imagesPerBoard) {
        // Büyük kategori: birden fazla sayfa gerektirir, sadece ilk sayfayı göster
        const pageCount = Math.ceil(count / imagesPerBoard);
        boardConfigs.push({
          tag: tag,
          page: 0, // İlk sayfa
          totalPages: pageCount,
          paintings: groupedByTag[tag].slice(0, imagesPerBoard),
          isMultiPage: true,
          allPaintings: groupedByTag[tag] // Tüm projeleri sakla
        });
      } else {
        // Küçük kategori: tek sayfa
        boardConfigs.push({
          tag: tag,
          page: 0,
          totalPages: 1,
          paintings: groupedByTag[tag],
          isMultiPage: false,
          allPaintings: groupedByTag[tag]
        });
      }
    });
    
    // Board configs'i kaydet
    this.boardData = {};
    boardConfigs.forEach((config) => {
      const key = config.isMultiPage ? `${config.tag}_${config.page}` : config.tag;
      this.boardData[key] = config;
      if (!this.boardPages[config.tag]) {
        this.boardPages[config.tag] = 0;
      }
    });
    
    // Logoları kare yapmak için aspect ratio 1:1
    const imageAspectRatio = 1; // Kare görünüm için 1:1

    // Her bir resmin boyutu 16 resmin sığabilmesi için küçültüldü
    const imageWidth = 0.3; // Logoları biraz daha küçült
    const imageHeight = imageWidth; // Kare için width ve height aynı

    // Resimler arasındaki boşluk azaltıldı
    const padding = 0.05; // 0.05'den 0.06'ya artırıldı (daha iyi görünüm için)

    // Panonun toplam boyutunu hesapla
    const boardWidth = gridColumns * imageWidth + (gridColumns + 1) * padding;
    const boardHeight = gridRows * imageHeight + (gridRows + 1) * padding;
    
    // Board configs'leri location'lara yerleştir (maksimum 6 pano)
    const maxBoards = Math.min(boardConfigs.length, this.paintingLocations.length);
    
    for (let boardIndex = 0; boardIndex < maxBoards; boardIndex++) {
      const config = boardConfigs[boardIndex];
      const location = this.paintingLocations[boardIndex];

      if (!config || !config.paintings || config.paintings.length === 0) continue;

        const boardGeometry = new PlaneGeometry(boardWidth, boardHeight);
        const boardMaterial = new MeshBasicMaterial({
          color: 0x1a1a1a,
          transparent: true,
          opacity: 0, // Tamamen transparent (0) veya yarı saydam (0.1-0.5) yapabilirsiniz
            side: DoubleSide,
        });
        const board = new Mesh(boardGeometry, boardMaterial);

        board.position.copy(location.position);
        board.rotation.y = location.angleY;
        board.translateZ(0.01);
        
        // Board'a userData ekle (sayfa geçişi için)
        board.userData = {
          tag: config.tag,
          currentPage: config.page,
          location: location
        };

        this.scene.add(board);

      // Bu panodaki resimleri yerleştir
      const paintingsToShow = config.paintings;
      
      paintingsToShow.forEach((dapp, imageIndex) => {
            const col = imageIndex % gridColumns;
            const row = Math.floor(imageIndex / gridColumns);

          // Resmin mainPaintingArray içindeki gerçek index'ini bul
          const paintingIndex = this.mainPaintingArray.findIndex(p => p.id === dapp.id);
          if (paintingIndex === -1) return;

          if (!dapp || !dapp.logo) return;

          // Logo texture'ını yükle
          try {
            this.loadTextureFromURL(dapp.logo, (logoTexture) => {
              try {
                if (!logoTexture) return;

                const imageGeometry = new PlaneGeometry(imageWidth, imageHeight);
                const imageMaterial = new MeshBasicMaterial({
                    map: logoTexture,
                    side: DoubleSide,
                    transparent: true,
                });

                const imagePlane = new Mesh(imageGeometry, imageMaterial);

                // Tıklanabilirlik için name ve userData ekle
                imagePlane.name = "gridPainting";
                imagePlane.userData = {
                    paintingIndex: paintingIndex,
                    paintingId: dapp.id,
                    dappData: dapp
                };

                const x = -boardWidth / 2 + padding + imageWidth / 2 + col * (imageWidth + padding);
                const y = boardHeight / 2 - padding - imageHeight / 2 - row * (imageHeight + padding);

                imagePlane.position.set(x, y, 0.01);

                board.add(imagePlane);
              } catch (err) {
                console.error("Grid painting oluşturma hatası:", dapp.logo, err);
              }
            });
          } catch (err) {
            console.error("Texture yükleme çağrısı hatası:", dapp.logo, err);
          }
    });

      // Her panonun (board) en üstüne tag adını ekle
      let labelText = config.tag;
      if (config.isMultiPage) {
        labelText += ` (${config.page + 1}/${config.totalPages})`;
      }
      
      // Sadece labelText varsa ve boş değilse text ekle
      if (labelText && labelText.trim() !== "") {
        const labelMesh = this.addTextLabel(board, labelText, {
          offsetY: boardHeight / 2 + 0.2, // Panonun en üstünden biraz yukarıda
          scale: 0.45, // Text boyutu (0.3'ten 0.45'e artırıldı)
          fontSize: 80, // Font boyutu (56'dan 80'e artırıldı)
          color: "#ffffff",
          bgColor: null
        });
        if (labelMesh) {
          labelMesh.userData.isLabel = true;
        }
      }
      
      // Eğer çok sayfalı kategori ise sayfa geçiş butonlarını ekle
      if (config.isMultiPage) {
        // Geri butonu (ilk sayfa değilse)
        if (config.page > 0) {
          this.addPrevPageButton(board, config, boardWidth, boardHeight, location);
        }
        // İleri butonu (son sayfa değilse)
        if (config.page < config.totalPages - 1) {
          this.addNextPageButton(board, config, boardWidth, boardHeight, location);
        }
      }
      
      // Board data'yı kaydet
      const key = config.isMultiPage ? `${config.tag}_${config.page}` : config.tag;
      this.boardData[key] = config;
    }
  }
  
  addPrevPageButton(board, config, boardWidth, boardHeight, location) {
    // "<" butonu oluştur
    const buttonTexture = this.createTextTexture("<", {
      fontSize: 100,
      fontFamily: "Arial, sans-serif",
      color: "#90908b", // Duvar renginin daha koyu versiyonu (0xf5f5f0 -> 0x90908b)
      bgColor: null,
      width: 200,
      height: 200,
      padding: 10,
    });
    
    const buttonGeom = new PlaneGeometry(0.4, 0.4);
    const buttonMaterial = this.setMaterialFromTexture(buttonTexture, 1);
    buttonMaterial.transparent = true;
    buttonMaterial.depthTest = true;
    buttonMaterial.depthWrite = false;
    buttonMaterial.color = new Color(0x90908b); // Duvar renginin daha koyu versiyonu
    
    const prevButton = new Mesh(buttonGeom, buttonMaterial);
    prevButton.name = `prevPageButton_${config.tag}_${config.page}`;
    prevButton.userData = {
      tag: config.tag,
      currentPage: config.page,
      prevPage: config.page - 1,
      totalPages: config.totalPages
    };
    prevButton.userData.normalColor = new Color(0x90908b); // Duvar renginin daha koyu versiyonu
    prevButton.userData.hoverColor = new Color(0x70706b); // Daha koyu (hover için)
    prevButton.renderOrder = 1001;
    
    // Butonu panonun soluna yerleştir (board'un lokal koordinat sisteminde)
    // Board'un sol tarafı: -X yönü
    const offsetX = -(boardWidth / 2 + 0.4); // Panonun solundan biraz dışarı
    prevButton.position.set(offsetX, 0, 0.05); // Z'yi biraz daha öne al
    
    // Butonu board'a ekle (lokal koordinat sisteminde)
    board.add(prevButton);
    
    // Butonu scene'e de ekle (raycasting için - world pozisyonunda)
    const worldPosition = new Vector3();
    board.getWorldPosition(worldPosition);
    
    // Board'un sol tarafını world koordinatlarında hesapla
    const leftVector = new Vector3(-1, 0, 0);
    leftVector.applyAxisAngle(new Vector3(0, 1, 0), board.rotation.y);
    leftVector.multiplyScalar(boardWidth / 2 + 0.4);
    
    // Scene'e ekle (raycasting için)
    const sceneButton = prevButton.clone();
    sceneButton.position.copy(worldPosition);
    sceneButton.position.add(leftVector);
    sceneButton.rotation.y = board.rotation.y;
    sceneButton.name = `prevPageButton_${config.tag}_${config.page}`;
    sceneButton.userData = { ...prevButton.userData };
    this.scene.add(sceneButton);
  }
  
  addNextPageButton(board, config, boardWidth, boardHeight, location) {
    // ">" butonu oluştur
    const buttonTexture = this.createTextTexture(">", {
      fontSize: 100,
      fontFamily: "Arial, sans-serif",
      color: "#90908b", // Duvar renginin daha koyu versiyonu (0xf5f5f0 -> 0x90908b)
      bgColor: null,
      width: 200,
      height: 200,
      padding: 10,
    });
    
    const buttonGeom = new PlaneGeometry(0.4, 0.4);
    const buttonMaterial = this.setMaterialFromTexture(buttonTexture, 1);
    buttonMaterial.transparent = true;
    buttonMaterial.depthTest = true;
    buttonMaterial.depthWrite = false;
    buttonMaterial.color = new Color(0x90908b); // Duvar renginin daha koyu versiyonu
    
    const nextButton = new Mesh(buttonGeom, buttonMaterial);
    nextButton.name = `nextPageButton_${config.tag}_${config.page}`;
    nextButton.userData = {
      tag: config.tag,
      currentPage: config.page,
      nextPage: config.page + 1,
      totalPages: config.totalPages
    };
    nextButton.userData.normalColor = new Color(0x90908b); // Duvar renginin daha koyu versiyonu
    nextButton.userData.hoverColor = new Color(0x70706b); // Daha koyu (hover için)
    nextButton.renderOrder = 1001;
    
    // Butonu panonun sağına yerleştir (board'un lokal koordinat sisteminde)
    // Board'un sağ tarafı: +X yönü, boardWidth / 2
    const offsetX = boardWidth / 2 + 0.4; // Panonun sağından biraz dışarı
    nextButton.position.set(offsetX, 0, 0.05); // Z'yi biraz daha öne al
    
    // Butonu board'a ekle (lokal koordinat sisteminde)
    // Board'un sağ tarafı: +X yönü
    board.add(nextButton);
    
    // Butonu scene'e de ekle (raycasting için - world pozisyonunda)
    // Board'un world pozisyonunu al
    const worldPosition = new Vector3();
    board.getWorldPosition(worldPosition);
    
    // Board'un sağ tarafını world koordinatlarında hesapla
    const rightVector = new Vector3(1, 0, 0);
    rightVector.applyAxisAngle(new Vector3(0, 1, 0), board.rotation.y);
    rightVector.multiplyScalar(boardWidth / 2 + 0.4);
    
    // Scene'e ekle (raycasting için)
    const sceneButton = nextButton.clone();
    sceneButton.position.copy(worldPosition);
    sceneButton.position.add(rightVector);
    sceneButton.rotation.y = board.rotation.y;
    sceneButton.name = `nextPageButton_${config.tag}_${config.page}`;
    sceneButton.userData = { ...nextButton.userData };
    this.scene.add(sceneButton);
  }
  
  goToNextPage(tag, currentPage) {
    console.log(`goToNextPage called: tag=${tag}, currentPage=${currentPage}`);
    const nextPage = currentPage + 1;
    const imagesPerBoard = 7 * 4; // 28
    
    // Board'u bul - tag ile
    const board = this.scene.children.find(child => {
      return child.userData && child.userData.tag === tag;
    });
    
    if (!board) {
      console.error(`Board not found for tag: ${tag}`);
      return;
    }
    
    console.log(`Board found:`, board);
    
    // Yeni sayfa verilerini al
    const config = this.boardData[`${tag}_0`] || this.boardData[tag];
    if (!config || !config.allPaintings) {
      console.error(`Config not found for tag: ${tag}`, this.boardData);
      return;
    }
    
    console.log(`Config found:`, config, `allPaintings length:`, config.allPaintings.length);
    
    const startIndex = nextPage * imagesPerBoard;
    const endIndex = startIndex + imagesPerBoard;
    const newPaintings = config.allPaintings.slice(startIndex, endIndex);
    
    console.log(`Page ${nextPage}: startIndex=${startIndex}, endIndex=${endIndex}, newPaintings.length=${newPaintings.length}`);
    
    if (newPaintings.length === 0) {
      console.error(`No paintings found for page ${nextPage}`);
      return;
    }
    
    // Eski logoları temizle
    const oldImages = board.children.filter(child => child.name === "gridPainting");
    oldImages.forEach(img => {
      if (img.material) {
        if (img.material.map) {
          img.material.map.dispose();
        }
        img.material.dispose();
      }
      board.remove(img);
    });
    
    // Eski sayfa geçiş butonlarını temizle (hem board'tan hem scene'den)
    const oldNextButton = board.children.find(child => child.name && child.name.startsWith("nextPageButton_"));
    if (oldNextButton) {
      if (oldNextButton.material) {
        if (oldNextButton.material.map) {
          oldNextButton.material.map.dispose();
        }
        oldNextButton.material.dispose();
      }
      board.remove(oldNextButton);
    }
    
    const oldPrevButton = board.children.find(child => child.name && child.name.startsWith("prevPageButton_"));
    if (oldPrevButton) {
      if (oldPrevButton.material) {
        if (oldPrevButton.material.map) {
          oldPrevButton.material.map.dispose();
        }
        oldPrevButton.material.dispose();
      }
      board.remove(oldPrevButton);
    }
    
    // Scene'deki butonları da temizle
    const oldSceneButtons = this.scene.children.filter(child => 
      (child.name && (child.name.startsWith("nextPageButton_") || child.name.startsWith("prevPageButton_"))) && 
      child.userData && child.userData.tag === tag && child.userData.currentPage === currentPage
    );
    oldSceneButtons.forEach(oldButton => {
      if (oldButton.material) {
        if (oldButton.material.map) {
          oldButton.material.map.dispose();
        }
        oldButton.material.dispose();
      }
      this.scene.remove(oldButton);
    });
    
    // Eski label'ı temizle
    const oldLabel = board.children.find(child => child.userData && child.userData.isLabel);
    if (oldLabel) {
      if (oldLabel.material) {
        if (oldLabel.material.map) {
          oldLabel.material.map.dispose();
        }
        oldLabel.material.dispose();
      }
      board.remove(oldLabel);
    }
    
    // Yeni logoları ekle
    const gridColumns = 7;
    const gridRows = 4;
    const imageWidth = 0.3;
    const imageHeight = imageWidth;
    const padding = 0.05;
    const boardWidth = gridColumns * imageWidth + (gridColumns + 1) * padding;
    const boardHeight = gridRows * imageHeight + (gridRows + 1) * padding;
    
    let loadedCount = 0;
    const totalToLoad = newPaintings.length;
    
    newPaintings.forEach((dapp, imageIndex) => {
      const col = imageIndex % gridColumns;
      const row = Math.floor(imageIndex / gridColumns);
      
      const paintingIndex = this.mainPaintingArray.findIndex(p => p.id === dapp.id);
      if (paintingIndex === -1 || !dapp || !dapp.logo) {
        console.warn(`Skipping dapp at index ${imageIndex}:`, dapp);
        return;
      }
      
      try {
        this.loadTextureFromURL(dapp.logo, (logoTexture) => {
          try {
            if (!logoTexture) {
              console.warn(`Failed to load texture for:`, dapp.logo);
              return;
            }
            
            const imageGeometry = new PlaneGeometry(imageWidth, imageHeight);
            const imageMaterial = new MeshBasicMaterial({
              map: logoTexture,
              side: DoubleSide,
              transparent: true,
            });
            
            const imagePlane = new Mesh(imageGeometry, imageMaterial);
            imagePlane.name = "gridPainting";
            imagePlane.userData = {
              paintingIndex: paintingIndex,
              paintingId: dapp.id,
              dappData: dapp
            };
            
            const x = -boardWidth / 2 + padding + imageWidth / 2 + col * (imageWidth + padding);
            const y = boardHeight / 2 - padding - imageHeight / 2 - row * (imageHeight + padding);
            
            imagePlane.position.set(x, y, 0.01);
            board.add(imagePlane);
            
            loadedCount++;
            if (loadedCount === totalToLoad) {
              console.log(`All ${totalToLoad} images loaded for page ${nextPage}`);
            }
          } catch (err) {
            console.error("Grid painting oluşturma hatası (next page):", dapp.logo, err);
          }
        });
      } catch (err) {
        console.error("Texture yükleme çağrısı hatası (next page):", dapp.logo, err);
      }
    });
    
    // Yeni label ekle
    const labelText = `${tag} (${nextPage + 1}/${config.totalPages})`;
    const labelMesh = this.addTextLabel(board, labelText, {
      offsetY: boardHeight / 2 + 0.2,
      scale: 0.45,
      fontSize: 80,
      color: "#ffffff",
      bgColor: null
    });
    if (labelMesh) {
      labelMesh.userData.isLabel = true;
    }
    
    // Yeni sayfa geçiş butonlarını ekle
    if (nextPage > 0) {
      // Geri butonu
      this.addPrevPageButton(board, {
        tag: tag,
        page: nextPage,
        totalPages: config.totalPages
      }, boardWidth, boardHeight, board.userData.location || null);
    }
    if (nextPage < config.totalPages - 1) {
      // İleri butonu
      this.addNextPageButton(board, {
        tag: tag,
        page: nextPage,
        totalPages: config.totalPages
      }, boardWidth, boardHeight, board.userData.location || null);
    }
    
    console.log(`Page ${nextPage} rendered successfully. Total images: ${newPaintings.length}`);
    
    // Board userData'yı güncelle
    board.userData.currentPage = nextPage;
    this.boardPages[tag] = nextPage;
  }
  
  goToPrevPage(tag, currentPage) {
    console.log(`goToPrevPage called: tag=${tag}, currentPage=${currentPage}`);
    const prevPage = currentPage - 1;
    const imagesPerBoard = 7 * 4; // 28
    
    // Board'u bul - tag ile
    const board = this.scene.children.find(child => {
      return child.userData && child.userData.tag === tag;
    });
    
    if (!board) {
      console.error(`Board not found for tag: ${tag}`);
      return;
    }
    
    console.log(`Board found:`, board);
    
    // Yeni sayfa verilerini al
    const config = this.boardData[`${tag}_0`] || this.boardData[tag];
    if (!config || !config.allPaintings) {
      console.error(`Config not found for tag: ${tag}`, this.boardData);
      return;
    }
    
    console.log(`Config found:`, config, `allPaintings length:`, config.allPaintings.length);
    
    const startIndex = prevPage * imagesPerBoard;
    const endIndex = startIndex + imagesPerBoard;
    const newPaintings = config.allPaintings.slice(startIndex, endIndex);
    
    console.log(`Page ${prevPage}: startIndex=${startIndex}, endIndex=${endIndex}, newPaintings.length=${newPaintings.length}`);
    
    if (newPaintings.length === 0) {
      console.error(`No paintings found for page ${prevPage}`);
      return;
    }
    
    // Eski logoları temizle
    const oldImages = board.children.filter(child => child.name === "gridPainting");
    oldImages.forEach(img => {
      if (img.material) {
        if (img.material.map) {
          img.material.map.dispose();
        }
        img.material.dispose();
      }
      board.remove(img);
    });
    
    // Eski sayfa geçiş butonlarını temizle (hem board'tan hem scene'den)
    const oldNextButton = board.children.find(child => child.name && child.name.startsWith("nextPageButton_"));
    if (oldNextButton) {
      if (oldNextButton.material) {
        if (oldNextButton.material.map) {
          oldNextButton.material.map.dispose();
        }
        oldNextButton.material.dispose();
      }
      board.remove(oldNextButton);
    }
    
    const oldPrevButton = board.children.find(child => child.name && child.name.startsWith("prevPageButton_"));
    if (oldPrevButton) {
      if (oldPrevButton.material) {
        if (oldPrevButton.material.map) {
          oldPrevButton.material.map.dispose();
        }
        oldPrevButton.material.dispose();
      }
      board.remove(oldPrevButton);
    }
    
    // Scene'deki butonları da temizle
    const oldSceneButtons = this.scene.children.filter(child => 
      (child.name && (child.name.startsWith("nextPageButton_") || child.name.startsWith("prevPageButton_"))) && 
      child.userData && child.userData.tag === tag && child.userData.currentPage === currentPage
    );
    oldSceneButtons.forEach(oldButton => {
      if (oldButton.material) {
        if (oldButton.material.map) {
          oldButton.material.map.dispose();
        }
        oldButton.material.dispose();
      }
      this.scene.remove(oldButton);
    });
    
    // Eski label'ı temizle
    const oldLabel = board.children.find(child => child.userData && child.userData.isLabel);
    if (oldLabel) {
      if (oldLabel.material) {
        if (oldLabel.material.map) {
          oldLabel.material.map.dispose();
        }
        oldLabel.material.dispose();
      }
      board.remove(oldLabel);
    }
    
    // Yeni logoları ekle
    const gridColumns = 7;
    const gridRows = 4;
    const imageWidth = 0.3;
    const imageHeight = imageWidth;
    const padding = 0.05;
    const boardWidth = gridColumns * imageWidth + (gridColumns + 1) * padding;
    const boardHeight = gridRows * imageHeight + (gridRows + 1) * padding;
    
    let loadedCount = 0;
    const totalToLoad = newPaintings.length;
    
    newPaintings.forEach((dapp, imageIndex) => {
      const col = imageIndex % gridColumns;
      const row = Math.floor(imageIndex / gridColumns);
      
      const paintingIndex = this.mainPaintingArray.findIndex(p => p.id === dapp.id);
      if (paintingIndex === -1 || !dapp || !dapp.logo) {
        console.warn(`Skipping dapp at index ${imageIndex}:`, dapp);
        return;
      }
      
      try {
        this.loadTextureFromURL(dapp.logo, (logoTexture) => {
          try {
            if (!logoTexture) {
              console.warn(`Failed to load texture for:`, dapp.logo);
              return;
            }
            
            const imageGeometry = new PlaneGeometry(imageWidth, imageHeight);
            const imageMaterial = new MeshBasicMaterial({
              map: logoTexture,
              side: DoubleSide,
              transparent: true,
            });
            
            const imagePlane = new Mesh(imageGeometry, imageMaterial);
            imagePlane.name = "gridPainting";
            imagePlane.userData = {
              paintingIndex: paintingIndex,
              paintingId: dapp.id,
              dappData: dapp
            };
            
            const x = -boardWidth / 2 + padding + imageWidth / 2 + col * (imageWidth + padding);
            const y = boardHeight / 2 - padding - imageHeight / 2 - row * (imageHeight + padding);
            
            imagePlane.position.set(x, y, 0.01);
            board.add(imagePlane);
            
            loadedCount++;
            if (loadedCount === totalToLoad) {
              console.log(`All ${totalToLoad} images loaded for page ${prevPage}`);
            }
          } catch (err) {
            console.error("Grid painting oluşturma hatası (prev page):", dapp.logo, err);
          }
        });
      } catch (err) {
        console.error("Texture yükleme çağrısı hatası (prev page):", dapp.logo, err);
      }
    });
    
    // Yeni label ekle
    const labelText = `${tag} (${prevPage + 1}/${config.totalPages})`;
    const labelMesh = this.addTextLabel(board, labelText, {
      offsetY: boardHeight / 2 + 0.2,
      scale: 0.45,
      fontSize: 80,
      color: "#ffffff",
      bgColor: null
    });
    if (labelMesh) {
      labelMesh.userData.isLabel = true;
    }
    
    // Yeni sayfa geçiş butonlarını ekle
    if (prevPage > 0) {
      // Geri butonu
      this.addPrevPageButton(board, {
        tag: tag,
        page: prevPage,
        totalPages: config.totalPages
      }, boardWidth, boardHeight, board.userData.location || null);
    }
    if (prevPage < config.totalPages - 1) {
      // İleri butonu
      this.addNextPageButton(board, {
        tag: tag,
        page: prevPage,
        totalPages: config.totalPages
      }, boardWidth, boardHeight, board.userData.location || null);
    }
    
    console.log(`Page ${prevPage} rendered successfully. Total images: ${newPaintings.length}`);
    
    // Board userData'yı güncelle
    board.userData.currentPage = prevPage;
    this.boardPages[tag] = prevPage;
  }

  setMaterialFromTexture(texture, opacity) {
    return new MeshBasicMaterial({
      map: texture,
      side: DoubleSide,
      transparent: true,
      opacity: opacity,
    });
  }

  setMainPainting() {
    const geometry = new PlaneGeometry(2.67 * 2.5, 1.75 * 2);
    
    // İlk dapp'in banner'ını yükle
    const firstDapp = this.mainPaintingArray[0];
    let initialTexture = this.resources.items.portfolio; // Fallback
    
    if (firstDapp && firstDapp.banner) {
      try {
        this.loadTextureFromURL(firstDapp.banner, (bannerTexture) => {
          try {
            if (bannerTexture && this.mainPainting && this.mainPainting.material) {
              initialTexture = bannerTexture;
              this.mainPainting.material.uniforms.uTexturePrev.value = bannerTexture;
              this.mainPainting.material.uniforms.uTextureNext.value = bannerTexture;
            }
          } catch (err) {
            console.error("Banner texture işleme hatası:", firstDapp.banner, err);
          }
        });
      } catch (err) {
        console.error("Banner texture yükleme hatası:", firstDapp.banner, err);
      }
    }

    const material = new ShaderMaterial({
      uniforms: {
        uTexturePrev: { value: initialTexture },
        uTextureNext: { value: initialTexture },
        uTransition: { value: 0.0 },
      },
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      side: DoubleSide,
    });
    material.needsUpdate = true;
    this.mainPainting = new Mesh(geometry, material);
    this.mainPainting.position.set(-5.58684, 0, 6.21397);
    this.mainPainting.rotateY(Math.PI);
    this.scene.add(this.mainPainting);

    this.initTextureNote(this.resources.items.nextButton);
    this.initTextureNote(this.resources.items.prevButton);

    const materialNext = this.setMaterialFromTexture(
      this.resources.items.nextButton,
      0.5
    );
    const materialPrev = this.setMaterialFromTexture(
      this.resources.items.prevButton,
      0.5
    );

    const geomButtons = new PlaneGeometry(0.8, 0.8);
    const prev = new Mesh(geomButtons, materialPrev);
    const next = new Mesh(geomButtons, materialNext);

    next.name = "nextButton";
    prev.name = "prevButton";

    next.position.set(-5.58684 + 4.5, -1.9, 6.21397 + 0.1);
    next.rotateY(Math.PI);

    prev.position.set(-5.58684 + 10, -1.9, 6.21397 + 0.1);
    prev.rotateY(Math.PI);

    this.scene.add(prev);
    this.scene.add(next);

    // "Visit" butonu - NEXT butonunun texture'ını referans alarak aynı stilde oluştur
    const nextButtonTexture = this.resources.items.nextButton;
    
    // NEXT butonunun texture boyutlarını al
    const textureWidth = nextButtonTexture.image ? nextButtonTexture.image.width : 512;
    const textureHeight = nextButtonTexture.image ? nextButtonTexture.image.height : 512;
    
    // NEXT butonunun stilini taklit et - aynı boyut ve font ayarları
    // NEXT butonunun texture'ına bakarak font boyutunu hesapla (texture yüksekliğinin yaklaşık %40'ı)
    const fontSize = Math.round(textureHeight * 0.35);
    
    const goToProjectTexture = this.createTextTexture("VISIT", {
      fontSize: fontSize, // NEXT butonunun font boyutuna göre
      fontFamily: "Arial, sans-serif", // NEXT butonunun font'u
      color: "#90908b", // Duvar renginin daha koyu versiyonu (0xf5f5f0 -> 0x90908b)
      bgColor: null, // Transparent
      width: textureWidth, // NEXT butonunun genişliği
      height: textureHeight, // NEXT butonunun yüksekliği
      padding: 0, // Padding yok, text merkeze hizalanacak
      letterSpacing: 0, // Letter spacing yok
      strokeColor: "#ffffff", // Beyaz stroke
      strokeWidth: Math.max(3, Math.round(fontSize * 0.2)), // Font boyutunun %20'si kadar stroke, minimum 3px
    });
    
    const goToProjectGeom = new PlaneGeometry(0.8, 0.8); 
    const goToProjectMaterial = this.setMaterialFromTexture(goToProjectTexture, 0.5); 
    // Duvar renginin daha koyu versiyonu için color property ekle
    goToProjectMaterial.color = new Color(0x90908b); // Duvar renginin daha koyu versiyonu (RGB: 144, 144, 139)
    const goToProject = new Mesh(goToProjectGeom, goToProjectMaterial);
    goToProject.name = "goToProjectButton";
    goToProject.userData.targetOpacity = 0.5; // İlk yüklemede default opacity
    goToProject.userData.normalColor = new Color(0x90908b); // Normal duvar renginin daha koyu versiyonu
    goToProject.userData.hoverColor = new Color(0x70706b); // Daha koyu (hover için)
    goToProject.renderOrder = 1000; // Raycasting için önemli
    // Prev ve Next'in ortası: (3.5 + 10) / 2 = 6.75
    goToProject.position.set(-5.58684 + 6.75, -0.7, 6.21397 + 0.1);
    goToProject.rotateY(Math.PI);
    // Raycasting için önemli: butonun görünür olduğundan emin ol
    goToProject.visible = true;
    this.scene.add(goToProject);

    // "X" butonu - VISIT ile aynı stil
    const xButtonTexture = this.createTextTexture("X", {
      fontSize: fontSize, // VISIT ile aynı font boyutu
      fontFamily: "Arial, sans-serif", // VISIT ile aynı font
      color: "#90908b", // Duvar renginin daha koyu versiyonu (0xf5f5f0 -> 0x90908b)
      bgColor: null, // Transparent
      width: textureWidth, // VISIT ile aynı genişlik
      height: textureHeight, // VISIT ile aynı yükseklik
      padding: 0, // Padding yok, text merkeze hizalanacak
      letterSpacing: 0, // Letter spacing yok
      strokeColor: "#ffffff", // Beyaz stroke
      strokeWidth: Math.max(3, Math.round(fontSize * 0.2)), // Font boyutunun %20'si kadar stroke, minimum 3px
    });
    const xButtonGeom = new PlaneGeometry(0.8, 0.8); // VISIT ile aynı boyut
    const xButtonMaterial = this.setMaterialFromTexture(xButtonTexture, 0.5); // VISIT ile aynı opacity
    // Duvar renginin daha koyu versiyonu için color property ekle
    xButtonMaterial.color = new Color(0x90908b); // Duvar renginin daha koyu versiyonu (RGB: 144, 144, 139)
    const xButton = new Mesh(xButtonGeom, xButtonMaterial);
    xButton.name = "xButton";
    xButton.userData.targetOpacity = 0.5; // İlk yüklemede default opacity
    xButton.userData.normalColor = new Color(0x90908b); // Normal duvar renginin daha koyu versiyonu
    xButton.userData.hoverColor = new Color(0x70706b); // Daha koyu (hover için)
    xButton.renderOrder = 1000; // Raycasting için önemli
    // GO PROJECT'in sağına: 6.75 + 0.7 = 7.75
    xButton.position.set(-5.58684 + 7.75, -0.7, 6.21397 + 0.1); // VISIT ile aynı yükseklik
    xButton.rotateY(Math.PI);
    // Raycasting için önemli: butonun görünür olduğundan emin ol
    xButton.visible = true;
    this.scene.add(xButton);

    const geomDescription = new PlaneGeometry(3 * 2, 1 * 2);

    // İlk dapp'in description'ını yükle
    const firstDappForDescription = this.mainPaintingArray[0];
    let initialDescriptionTexture = this.resources.items.portfolioDescription; // Fallback
    
    if (firstDappForDescription && firstDappForDescription.description) {
      const descriptionTexture = this.createTextTexture(firstDappForDescription.description, {
        fontSize: 52, // Biraz daha büyük
        fontFamily: "'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif", // Daha modern font
        color: "#f0f0f0", // Biraz daha yumuşak beyaz (#ffffff yerine)
        bgColor: null, // Transparent arka plan
        width: 1920,
        height: 640,
        padding: 50, // Biraz daha fazla padding
        wordWrap: true,
        maxWidth: 1820, // width - padding * 2
      });
      initialDescriptionTexture = descriptionTexture;
    }

    const materialDescription = this.setMaterialFromTexture(
      initialDescriptionTexture,
      1
    );
    this.description = new Mesh(geomDescription, materialDescription);

    this.description.position.set(-5.58684 + 7.00, 0.35, 6.21397 + 0.1001);
    this.description.scale.set(1.25, 1.25, 1);
    this.description.rotateY(Math.PI);

    this.scene.add(this.description);
    
    // İlk yüklemede GO PROJECT ve X butonlarını güncelle
    // setMainPainting tamamlandıktan sonra updateMainPainting'i çağır
    // Ama butonlar henüz oluşturulmadığı için setTimeout kullan
    setTimeout(() => {
      if (firstDappForDescription) {
        this.updateMainPainting();
      }
    }, 100);
  }

  increaseIndex() {
    this.currentIndex = (this.currentIndex + 1) % this.mainPaintingArray.length;
    this.updateMainPainting();
  }
  
  decreaseIndex() {
    this.currentIndex =
      (this.currentIndex - 1 + this.mainPaintingArray.length) %
      this.mainPaintingArray.length;
    this.updateMainPainting();
  }
  
  // Grid'deki bir resme tıklandığında çağrılacak metod
  selectPaintingByIndex(index) {
    if (index >= 0 && index < this.mainPaintingArray.length) {
      this.currentIndex = index;
      this.updateMainPainting();
    }
  }
  
  goToProjectClick() {
    const painting = this.mainPaintingArray[this.currentIndex];
    if (painting.url) {
      window.open(painting.url);
    }
  }
  
  xButtonClick() {
    const painting = this.mainPaintingArray[this.currentIndex];
    console.log("xButtonClick called", painting);
    if (painting && painting.twitter) {
      console.log("Opening Twitter URL:", painting.twitter);
      window.open(painting.twitter, '_blank');
    } else {
      console.log("No Twitter URL found for painting:", painting);
    }
  }
  
  removeMesh(mesh) {
    if (this.scene.children.includes(mesh)) {
      this.scene.remove(mesh);
    }
  }
  
  addMesh(mesh) {
    if (!this.scene.children.includes(mesh)) {
      this.scene.add(mesh);
    }
  }

  checkAllSeenPaintings() {
    // Canvas explorer trophy is now handled by trackTagClick (6 different tags)
    // This method is kept for backwards compatibility but won't award the trophy
    const allSeen = this.mainPaintingArray.every((painting) => {
      return painting.seen === true;
    });
    if (allSeen) {
      this.trophyAllSeen = true;
      // Trophy is now awarded via trackTagClick when 6 different tags are clicked
    }
  }

  updateMainPainting() {
    this.transition = true;
    const painting = this.mainPaintingArray[this.currentIndex];
    
    // Banner'ı yükle ve göster
    if (painting.banner) {
      try {
        this.loadTextureFromURL(painting.banner, (bannerTexture) => {
          try {
            if (bannerTexture) {
              this.changeMainPainting(bannerTexture);
            }
          } catch (err) {
            console.error("Banner texture işleme hatası (updateMainPainting):", painting.banner, err);
          }
        });
      } catch (err) {
        console.error("Banner texture yükleme hatası (updateMainPainting):", painting.banner, err);
      }
    }
    
    // Description'ı text olarak göster
    if (painting.description) {
    gsap.to(this.description.material, {
      opacity: 0,
      duration: 0.5,
      onComplete: () => {
          // Eski texture'ı temizle
          if (this.description.material.map) {
        this.description.material.map.dispose();
          }
        this.description.material.dispose();
          
          // Description text texture'ı oluştur (word wrap ile)
          const descriptionTexture = this.createTextTexture(painting.description, {
            fontSize: 52, // Biraz daha büyük
            fontFamily: "'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif", // Daha modern font
            color: "#f0f0f0", // Biraz daha yumuşak beyaz (#ffffff yerine)
            bgColor: null, // Transparent arka plan
            width: 1920,
            height: 640,
            padding: 50, // Biraz daha fazla padding
            wordWrap: true,
            maxWidth: 1820, // width - padding * 2
          });
          
        this.description.material = this.setMaterialFromTexture(
            descriptionTexture,
          0
        );

        gsap.to(this.description.material, { opacity: 1, duration: 0.5 });
      },
    });
    }
    
    if (!painting.seen) {
      painting.seen = true;
    }
    if (!this.trophyAllSeen) {
      this.checkAllSeenPaintings();
    }
    
    // GO PROJECT ve X butonlarını güncelle
    const goToProjectButton = this.scene.children.find(child => child.name === "goToProjectButton");
    const xButton = this.scene.children.find(child => child.name === "xButton");
    
    if (goToProjectButton) {
      if (painting.url) {
        goToProjectButton.userData.targetOpacity = 1;
        gsap.to(goToProjectButton.material, { opacity: 1, duration: 0.5 });
      } else {
        goToProjectButton.userData.targetOpacity = 0.3;
        gsap.to(goToProjectButton.material, { opacity: 0.3, duration: 0.5 });
      }
    }
    
    if (xButton) {
      if (painting.twitter) {
        xButton.userData.targetOpacity = 1;
        gsap.to(xButton.material, { opacity: 1, duration: 0.5 });
        } else {
        xButton.userData.targetOpacity = 0.3;
        gsap.to(xButton.material, { opacity: 0.3, duration: 0.5 });
      }
        }
  }

  changeMainPainting(nextTexture) {
    this.mainPainting.material.uniforms.uTextureNext.value = nextTexture;
    gsap.fromTo(
      this.mainPainting.material.uniforms.uTransition,
      { value: 0 },
      {
        value: 1,
        duration: 1,
        repeatRefresh: true,
        onComplete: () => {
          this.transition = false;
          this.mainPainting.material.uniforms.uTransition.value = 0;
          this.mainPainting.material.uniforms.uTexturePrev.value =
            this.mainPainting.material.uniforms.uTextureNext.value.clone();
        },
      }
    );
  }
}