import {
  Clock,
  Vector3,
  Raycaster,
  Vector2,
} from "three";
import Experience from "./Experience.js";
import { Capsule } from "three/examples/jsm/math/Capsule.js";
import { Octree } from "three/examples/jsm/math/Octree.js";
// Pause menu kaldırıldı
import gsap from "gsap";

export default class Navigation {
  constructor() {
    this.experience = new Experience();
    this.sizes = this.experience.sizes;
    this.scene = this.experience.scene;
    this.camera = this.experience.camera;
    this.trophy = this.experience.world.trophy;
    this.vase = this.experience.world.vase;
    this.time = this.experience.time;
    this.paintings = this.experience.world.paintings;
    this.clock = new Clock();
    this.GRAVITY = 18;
    this.STEPS_PER_FRAME = 5;
    this.baseJumpHeight = 5; 
    this.jumpHeight = this.baseJumpHeight; // Current jump height (can be modified by trophies)
    this.baseSpeedMultiplier = 15; // Base speed multiplier (on ground)
    this.baseAirSpeedMultiplier = 8; // Base speed multiplier (in air)
    this.headBobTimer = 0;
    this.headBobActive = false;
    this.prevDeltaY = 0;
    this.isHigher = false;
    this.playerVelocity = new Vector3();
    this.playerDirection = new Vector3(0, 0, 0);
    this.footstep = 1;
    this.playerOnFloor = false;
    this.raycaster = new Raycaster();
    this.keyStates = {};
    this.container = document.getElementById("container");
    this.dot = document.querySelector(".dot");
    this.pauseMenu = document.querySelector(".pause-menu");
    this.doorTrophyObtained = false;
    this.vaseTrophyObtained = false;
    this.nextTrophyObtained = false;
    this.prevTrophyObtained = false;
    this.visitTrophyObtained = false;
    this.spaceIsPressed = false;
    this.config = this.experience.config;
    this.isMobile = this.config.isMobile;
    
    // Touch controls
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.touchCurrentX = 0;
    this.touchCurrentY = 0;
    this.touchActive = false;
    this.touchMoveActive = false;
    this.lastTouchTime = 0;
    
    // Virtual joystick
    this.joystickActive = false;
    this.joystickCenterX = 0;
    this.joystickCenterY = 0;
    this.joystickRadius = 60;
    this.joystickStick = null;
    this.joystickBase = null;
    
    // Camera touch area
    this.cameraTouchActive = false;
    this.cameraTouchStartX = 0;
    this.cameraTouchStartY = 0;
    this.cameraTouchCurrentX = 0;
    this.cameraTouchCurrentY = 0;
    
    // Mobil otomatik seçim timer'ı (3 saniye)
    this.autoSelectTimer = 0;
    this.autoSelectTarget = null;
    this.autoSelectTargetData = null;
    this.autoSelectDuration = 3000; // 3 saniye (milisaniye)
    
    this.initEvents();
    this.currentObjectRaycasted = null;
    this.currentObjectRaycastedData = null;
    this.playerCollider = new Capsule(
      new Vector3(0, 0.35, 0),
      new Vector3(0, 1, 0),
      0.35
    );
    this.worldOctree = new Octree();
    this.modelToCollide = this.experience.world.baked.collision;
    this.worldOctree.fromGraphNode(this.modelToCollide);

    // Pause menu kaldırıldı - direkt pointer lock iste (sadece desktop'ta)
    if (!this.isMobile) {
      document.body.requestPointerLock();
    }
  }
  initEvents() {
    // Event listener for keydown
    document.addEventListener("keydown", this.handleKeyDown);

    // Event listener for keyup
    document.addEventListener("keyup", this.handleKeyUp);

    // Event listener for mousedown
    document.addEventListener("mousedown", this.handleMouseDown);

    // Event listener for pointerlockchange
    document.addEventListener(
      "pointerlockchange",
      this.handlePointerLockChange
    );

    // Event listener for mousemove
    document.body.addEventListener("mousemove", this.handleMouseMove);
    
    // Touch events for mobile
    if (this.isMobile) {
      this.initMobileControls();
    }
  }
  
  initMobileControls() {
    // Joystick elementleri
    this.joystickBase = document.getElementById('joystick-base');
    this.joystickStick = document.getElementById('joystick-stick');
    const joystickContainer = document.getElementById('joystick-container');
    const cameraTouchArea = document.getElementById('camera-touch-area');
    const jumpButton = document.getElementById('jump-button');
    
    if (!this.joystickBase || !this.joystickStick || !joystickContainer) {
      console.warn('Mobile controls elements not found');
      return;
    }
    
    joystickContainer.addEventListener("touchstart", this.handleJoystickStart, { passive: false });
    document.addEventListener("touchmove", this.handleJoystickMove, { passive: false });
    document.addEventListener("touchend", this.handleJoystickEnd, { passive: false });
    document.addEventListener("touchcancel", this.handleJoystickEnd, { passive: false });
    
    if (cameraTouchArea) {
      cameraTouchArea.addEventListener("touchstart", this.handleCameraTouchStart, { passive: false });
      document.addEventListener("touchmove", this.handleCameraTouchMove, { passive: false });
      document.addEventListener("touchend", this.handleCameraTouchEnd, { passive: false });
      document.addEventListener("touchcancel", this.handleCameraTouchEnd, { passive: false });
    }
    
    if (jumpButton) {
      jumpButton.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (this.playerOnFloor) {
          this.playerVelocity.y = this.jumpHeight;
          window.parent.postMessage("footstep03", "*");
        }
      }, { passive: false });
    }
    
    // Genel touch event'leri (etkileşim için)
    document.addEventListener("touchstart", this.handleTouchStart, { passive: false });
    document.addEventListener("touchend", this.handleTouchEnd, { passive: false });
  }

  // Handler for keydown event
  handleKeyDown = (event) => {
    // Trophy collection toggle (T key) - also acts like ESC (exits pointer lock)
    if (event.code === "KeyT" || event.key === "t" || event.key === "T") {
      event.preventDefault();
      
      // Exit pointer lock (like ESC does) to pause the game
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
      
      // Toggle trophy collection
      if (this.trophy && typeof this.trophy.toggleTrophyCollection === "function") {
        this.trophy.toggleTrophyCollection();
      }
      return;
    }
    
    if (event.code == "Space") {
      if (!this.spaceIsPressed) {
        this.spaceIsPressed = true;
        this.keyStates[event.code] = true;
      }
    } else {
      this.keyStates[event.code] = true;
    }
  };

  // Handler for keyup event
  handleKeyUp = (event) => {
    if (event.code == "Space") {
      if (this.spaceIsPressed) {
        this.spaceIsPressed = false;
        this.keyStates[event.code] = false;
      }
    } else {
      this.keyStates[event.code] = false;
    }
  };

  // Handler for mousedown event
  handleMouseDown = () => {
    if (!document.pointerLockElement) {
      document.body.requestPointerLock();
    } else {
      if (this.paintings.transition) {
        return;
      }
      if (this.currentObjectRaycasted) {
        this.handleObjectInteraction();
      }
    }
  };

  // Handler for pointerlockchange event
  handlePointerLockChange = () => {
    if (!document.pointerLockElement) {
      // Pointer lock kaybolduğunda pause menu göster (sadece desktop'ta)
      if (!this.isMobile) {
        this.dot.style.display = "none";
        if (this.pauseMenu) {
          this.pauseMenu.classList.add("visible");
        }
      }
      Object.keys(this.keyStates).forEach(
        (key) => (this.keyStates[key] = false)
      );
      // Otomatik olarak tekrar pointer lock iste (trophy collection açık değilse, sadece desktop'ta)
      if (!this.isMobile) {
        setTimeout(() => {
          // Trophy collection açık değilse pointer lock'u tekrar al
          if (this.trophy && this.trophy.trophyCollection && !this.trophy.trophyCollection.classList.contains("visible")) {
            document.body.requestPointerLock();
          }
        }, 100);
      }
    } else {
      this.dot.style.display = "block";
      if (this.pauseMenu) {
        this.pauseMenu.classList.remove("visible");
      }
    }
  };

  // Handler for mousemove event
  handleMouseMove = (event) => {
    if (document.pointerLockElement === document.body) {
      this.camera.instance.rotation.x -= event.movementY / 500;
      this.camera.instance.rotation.x = Math.max(
        -Math.PI / 2,
        Math.min(Math.PI / 2, this.camera.instance.rotation.x)
      );

      // Rotación horizontal sin límites
      this.camera.instance.rotation.y -= event.movementX / 500;
    }
  };

  // Joystick handlers
  handleJoystickStart = (event) => {
    event.preventDefault();
    const touch = event.touches[0];
    const rect = this.joystickBase.getBoundingClientRect();
    this.joystickCenterX = rect.left + rect.width / 2;
    this.joystickCenterY = rect.top + rect.height / 2;
    this.joystickActive = true;
    this.updateJoystick(touch.clientX, touch.clientY);
  };

  handleJoystickMove = (event) => {
    if (this.joystickActive && this.joystickBase) {
      event.preventDefault();
      const touch = Array.from(event.touches).find(t => {
        const rect = this.joystickBase.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const distance = Math.sqrt(
          Math.pow(t.clientX - centerX, 2) +
          Math.pow(t.clientY - centerY, 2)
        );
        return distance < 150; // Joystick alanı içinde
      });
      
      if (touch) {
        this.updateJoystick(touch.clientX, touch.clientY);
      }
    }
  };

  handleJoystickEnd = (event) => {
    if (this.joystickActive && event.touches.length === 0) {
      this.joystickActive = false;
      this.resetJoystick();
      // Hareketleri durdur
      this.keyStates["KeyW"] = false;
      this.keyStates["KeyS"] = false;
      this.keyStates["KeyA"] = false;
      this.keyStates["KeyD"] = false;
    }
  };

  updateJoystick(touchX, touchY) {
    const deltaX = touchX - this.joystickCenterX;
    const deltaY = touchY - this.joystickCenterY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    // Joystick stick pozisyonu
    let stickX = deltaX;
    let stickY = deltaY;
    
    if (distance > this.joystickRadius) {
      // Joystick sınırını aşmış, normalize et
      stickX = (deltaX / distance) * this.joystickRadius;
      stickY = (deltaY / distance) * this.joystickRadius;
    }
    
    if (this.joystickStick) {
      this.joystickStick.style.transform = `translate(${stickX}px, ${stickY}px)`;
    }
    
    // Hareket yönünü hesapla
    const normalizedX = distance > 0 ? deltaX / Math.max(distance, this.joystickRadius) : 0;
    const normalizedY = distance > 0 ? deltaY / Math.max(distance, this.joystickRadius) : 0;
    
    // İleri/geri (Y ekseni)
    if (normalizedY < -0.3) {
      this.keyStates["KeyW"] = true;
      this.keyStates["KeyS"] = false;
    } else if (normalizedY > 0.3) {
      this.keyStates["KeyS"] = true;
      this.keyStates["KeyW"] = false;
    } else {
      this.keyStates["KeyW"] = false;
      this.keyStates["KeyS"] = false;
    }
    
    // Sağa/sola (X ekseni)
    if (normalizedX > 0.3) {
      this.keyStates["KeyD"] = true;
      this.keyStates["KeyA"] = false;
    } else if (normalizedX < -0.3) {
      this.keyStates["KeyA"] = true;
      this.keyStates["KeyD"] = false;
    } else {
      this.keyStates["KeyA"] = false;
      this.keyStates["KeyD"] = false;
    }
  }

  resetJoystick() {
    if (this.joystickStick) {
      this.joystickStick.style.transform = 'translate(0, 0)';
    }
  }

  // Camera touch handlers
  handleCameraTouchStart = (event) => {
    event.preventDefault();
    const touch = event.touches[0];
    this.cameraTouchStartX = touch.clientX;
    this.cameraTouchStartY = touch.clientY;
    this.cameraTouchCurrentX = touch.clientX;
    this.cameraTouchCurrentY = touch.clientY;
    this.cameraTouchActive = true;
  };

  handleCameraTouchMove = (event) => {
    if (this.cameraTouchActive) {
      event.preventDefault();
      const touch = Array.from(event.touches).find(t => {
        const rect = document.getElementById('camera-touch-area').getBoundingClientRect();
        return t.clientX >= rect.left && t.clientX <= rect.right &&
               t.clientY >= rect.top && t.clientY <= rect.bottom;
      });
      
      if (touch) {
        const deltaX = touch.clientX - this.cameraTouchCurrentX;
        const deltaY = touch.clientY - this.cameraTouchCurrentY;
        
        // Camera rotation
        this.camera.instance.rotation.y -= deltaX / 300;
        this.camera.instance.rotation.x -= deltaY / 300;
        this.camera.instance.rotation.x = Math.max(
          -Math.PI / 2,
          Math.min(Math.PI / 2, this.camera.instance.rotation.x)
        );
        
        this.cameraTouchCurrentX = touch.clientX;
        this.cameraTouchCurrentY = touch.clientY;
      }
    }
  };

  handleCameraTouchEnd = (event) => {
    if (this.cameraTouchActive && event.touches.length === 0) {
      this.cameraTouchActive = false;
    }
  };

  // Genel touch handlers (etkileşim için)
  handleTouchStart = (event) => {
    // Sadece joystick ve camera area dışındaki dokunmalar için
    const target = event.target;
    if (!target.closest('#joystick-container') && 
        !target.closest('#camera-touch-area') && 
        !target.closest('#jump-button')) {
      this.lastTouchTime = Date.now();
    }
  };

  handleTouchEnd = (event) => {
    // Kısa dokunma = etkileşim (joystick/camera dışında)
    const target = event.target;
    if (!target.closest('#joystick-container') && 
        !target.closest('#camera-touch-area') && 
        !target.closest('#jump-button')) {
      const touchDuration = Date.now() - this.lastTouchTime;
      if (touchDuration < 300) {
        // Raycasting zaten updateRaycaster'da yapılıyor, direkt etkileşime geç
        if (this.currentObjectRaycasted) {
          this.handleObjectInteraction();
        }
      }
      // Timer'ı resetle
      this.resetAutoSelectTimer();
    }
  };
  
  // Touch için raycasting güncelleme (artık kullanılmıyor, updateRaycaster kullanılıyor)
  updateRaycasterForTouch(touchX, touchY) {
    // Touch pozisyonunu normalized device coordinates'e çevir
    const x = (touchX / window.innerWidth) * 2 - 1;
    const y = -(touchY / window.innerHeight) * 2 + 1;
    
    this.raycaster.setFromCamera(new Vector2(x, y), this.camera.instance);
    const intersects = this.raycaster
      .intersectObjects(this.scene.children, true)
      .filter((intersect) => intersect.object.name !== "overlay" && intersect.object.name !== "");

    if (intersects.length) {
      const currentIntersectedObject = intersects[0].object;
      const descriptionNames = [
        "nextButton",
        "prevButton",
        "goToProjectButton",
        "xButton",
      ];
      
      // Next/Prev page button'ları için özel kontrol
      if (currentIntersectedObject.name && (currentIntersectedObject.name.startsWith("nextPageButton_") || currentIntersectedObject.name.startsWith("prevPageButton_"))) {
        this.currentObjectRaycasted = currentIntersectedObject.name;
        this.currentObjectRaycastedData = null;
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        const material = currentIntersectedObject.material;
        if (currentIntersectedObject.userData.hoverColor) {
          gsap.to(material.color, {
            r: currentIntersectedObject.userData.hoverColor.r,
            g: currentIntersectedObject.userData.hoverColor.g,
            b: currentIntersectedObject.userData.hoverColor.b,
            duration: 0.1,
            ease: "power1.inOut",
          });
        }
        gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer(currentIntersectedObject.name, null);
        }
        return;
      }

      // Grid'deki resimlere tıklanabilirlik ekle
      if (currentIntersectedObject.name === "gridPainting") {
        this.currentObjectRaycasted = "gridPainting";
        this.currentObjectRaycastedData = {
          ...currentIntersectedObject.userData,
          object: currentIntersectedObject
        };
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer("gridPainting", this.currentObjectRaycastedData);
        }
        this.resetButtonOpacity();
      } else if (descriptionNames.includes(currentIntersectedObject.name)) {
        this.currentObjectRaycasted = currentIntersectedObject.name;
        this.currentObjectRaycastedData = null;
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        const material = currentIntersectedObject.material;
        if (currentIntersectedObject.name === "goToProjectButton" || currentIntersectedObject.name === "xButton") {
          gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
          if (currentIntersectedObject.userData.hoverColor) {
            gsap.to(material.color, {
              r: currentIntersectedObject.userData.hoverColor.r,
              g: currentIntersectedObject.userData.hoverColor.g,
              b: currentIntersectedObject.userData.hoverColor.b,
              duration: 0.1,
              ease: "power1.inOut",
            });
          }
        } else {
          gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
        }
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer(currentIntersectedObject.name, null);
        }
      } else {
        if (this.dot.classList.contains("increase-dot")) {
          this.dot.classList.remove("increase-dot");
        }
        this.resetButtonOpacity();
        this.currentObjectRaycasted = null;
        this.currentObjectRaycastedData = null;
        // Mobil timer'ı resetle
        if (this.isMobile) {
          this.resetAutoSelectTimer();
        }
      }
    } else {
      if (this.dot.classList.contains("increase-dot")) {
        this.dot.classList.remove("increase-dot");
      }
      this.resetButtonOpacity();
      this.currentObjectRaycasted = null;
      this.currentObjectRaycastedData = null;
      // Mobil timer'ı resetle
      if (this.isMobile) {
        this.resetAutoSelectTimer();
      }
    }
  }

  // Handler for interacting with objects
  handleObjectInteraction = () => {
    // Next page button kontrolü
    if (this.currentObjectRaycasted && this.currentObjectRaycasted.startsWith("nextPageButton_")) {
      const button = this.scene.children.find(child => child.name === this.currentObjectRaycasted);
      if (button && button.userData) {
        console.log("Next page button clicked:", button.userData);
        window.parent.postMessage("start", "*");
        this.paintings.goToNextPage(button.userData.tag, button.userData.currentPage);
        this.currentObjectRaycasted = null;
        if (this.dot.classList.contains("increase-dot")) {
          this.dot.classList.remove("increase-dot");
        }
        this.resetButtonOpacity();
      }
      return;
    }
    
    // Prev page button kontrolü
    if (this.currentObjectRaycasted && this.currentObjectRaycasted.startsWith("prevPageButton_")) {
      const button = this.scene.children.find(child => child.name === this.currentObjectRaycasted);
      if (button && button.userData) {
        console.log("Prev page button clicked:", button.userData);
        window.parent.postMessage("start", "*");
        this.paintings.goToPrevPage(button.userData.tag, button.userData.currentPage);
        this.currentObjectRaycasted = null;
        if (this.dot.classList.contains("increase-dot")) {
          this.dot.classList.remove("increase-dot");
        }
        this.resetButtonOpacity();
      }
      return;
    }
    
    const interactionMap = {
      gridPainting: {
        action: () => {
          window.parent.postMessage("start", "*");
          if (this.currentObjectRaycastedData && this.currentObjectRaycastedData.paintingIndex !== undefined) {
            this.paintings.selectPaintingByIndex(this.currentObjectRaycastedData.paintingIndex);
            
            // Track tag click for canvas explorer trophy (6 different tags)
            let clickedObject = this.currentObjectRaycastedData?.object;
            
            if (!clickedObject) {
              // Try to find it in scene
              if (this.currentObjectRaycastedData?.paintingIndex !== undefined) {
                // Find the specific painting by traversing scene
                this.scene.traverse((child) => {
                  if (child.name === "gridPainting" && child.userData?.paintingIndex === this.currentObjectRaycastedData.paintingIndex) {
                    clickedObject = child;
                  }
                });
              }
            }
            
            if (clickedObject) {
              // Try to find board parent (might be nested)
              let boardParent = clickedObject.parent;
              while (boardParent && !boardParent.userData?.tag) {
                boardParent = boardParent.parent;
              }
              
              if (boardParent && boardParent.userData && boardParent.userData.tag) {
                const tag = boardParent.userData.tag;
                if (this.trophy && typeof this.trophy.trackTagClick === "function") {
                  this.trophy.trackTagClick(tag);
                }
              }
            }
          }
        },
      },
      nextButton: {
        action: () => {
          window.parent.postMessage("start", "*");
          this.paintings.increaseIndex();
          if (!this.nextTrophyObtained) {
            this.nextTrophyObtained = true;
            this.trophy.showTrophy("nextButton", "bronze");
          }
        },
      },
      prevButton: {
        action: () => {
          window.parent.postMessage("start", "*");
          this.paintings.decreaseIndex();
          if (!this.prevTrophyObtained) {
            this.prevTrophyObtained = true;
            this.trophy.showTrophy("prevButton", "bronze");
          }
        },
      },
      goToProjectButton: {
        action: () => {
          window.parent.postMessage("start", "*");
          this.paintings.goToProjectClick();
          if (!this.visitTrophyObtained) {
            this.visitTrophyObtained = true;
            this.trophy.showTrophy("visit", "bronze");
          }
        },
      },
      xButton: {
        action: () => {
          window.parent.postMessage("start", "*");
          this.paintings.xButtonClick();
        },
      },
      door: {
        action: () => {
          this.doorTrophyObtained = true;
          this.currentObjectRaycasted = null;
          if (this.dot.classList.contains("increase-dot")) {
            this.dot.classList.remove("increase-dot");
          }

          window.parent.postMessage("door", "*");
          this.trophy.showTrophy("door", "silver");
        },
      },
      vase: {
        action: () => {
          this.vaseTrophyObtained = true;
          this.currentObjectRaycasted = null;
          if (this.dot.classList.contains("increase-dot")) {
            this.dot.classList.remove("increase-dot");
          }
          this.experience.world.vase.breakVase();
          this.trophy.showTrophy("vase", "silver");
        },
      },
    };

    const interaction = interactionMap[this.currentObjectRaycasted];
    if (interaction) {
      interaction.action();
    }
  };

  getForwardVector() {
    this.camera.instance.getWorldDirection(this.playerDirection);
    this.playerDirection.y = 0;
    this.playerDirection.normalize();

    return this.playerDirection;
  }
  getSideVector() {
    this.camera.instance.getWorldDirection(this.playerDirection);
    this.playerDirection.y = 0;
    this.playerDirection.normalize();
    this.playerDirection.cross(this.camera.instance.up);

    return this.playerDirection;
  }

  playerCollisions() {
    const result = this.worldOctree.capsuleIntersect(this.playerCollider);

    this.playerOnFloor = false;

    if (result) {
      this.playerOnFloor = result.normal.y > 0;

      if (!this.playerOnFloor) {
        this.playerVelocity.addScaledVector(
          result.normal,
          -result.normal.dot(this.playerVelocity)
        );
      }
      this.playerCollider.translate(result.normal.multiplyScalar(result.depth));
    }
  }

  updatePlayer(deltaTime) {
    let damping = Math.exp(-4 * deltaTime) - 1;

    if (!this.playerOnFloor) {
      this.playerVelocity.y -= this.GRAVITY * deltaTime;

      // small air resistance
      damping *= 0.02;
    }

    this.playerVelocity.addScaledVector(this.playerVelocity, damping);

    const deltaPosition = this.playerVelocity.clone().multiplyScalar(deltaTime);
    this.playerCollider.translate(deltaPosition);

    this.playerCollisions();

    this.camera.instance.position.copy(this.playerCollider.end);
    this.camera.instance.position.y += 0.7;
    const deltaY = Math.sin(this.headBobTimer * 12) * 0.06; // 17 -> 12 (daha uzun adımlar için)

    if (deltaY > this.prevDeltaY && this.isHigher) {
      this.isHigher = false;
      if (this.playerOnFloor) {
        window.parent.postMessage("footstep0" + this.footstep, "*");
      }
      this.footstep = this.footstep == 1 ? 2 : 1;
    } else if (deltaY < this.prevDeltaY && !this.isHigher) {
      this.isHigher = true;
    }

    this.prevDeltaY = deltaY;

    this.camera.instance.position.y += deltaY;
  }
  controls(deltaTime) {
    // Mobilde pointer lock yok, direkt devam et
    if (!this.isMobile && !document.pointerLockElement) {
      return;
    }

    const forwardVelocity = this.keyStates["KeyW"] || this.keyStates["KeyS"];
    const lateralVelocity = this.keyStates["KeyA"] || this.keyStates["KeyD"];

    // Set head bobbing active if there's any movement
    this.headBobActive = forwardVelocity || lateralVelocity;

    // Check if platinum trophy is earned and update jump height and speed
    const hasPlatinumTrophy = this.trophy && this.trophy.earnedTrophies && this.trophy.earnedTrophies.platinum;
    
    if (hasPlatinumTrophy) {
      this.jumpHeight = this.baseJumpHeight * 5; // 5x jump height for platinum trophy
    } else {
      this.jumpHeight = this.baseJumpHeight; // Normal jump height
    }

    // Calculate speed based on whether the player is on the floor and platinum trophy
    const speedMultiplier = this.playerOnFloor 
      ? (hasPlatinumTrophy ? this.baseSpeedMultiplier * 5 : this.baseSpeedMultiplier)
      : (hasPlatinumTrophy ? this.baseAirSpeedMultiplier * 5 : this.baseAirSpeedMultiplier);
    const speedDelta = deltaTime * speedMultiplier;

    // Apply movement based on key states
    if (this.keyStates["KeyW"]) {
      this.playerVelocity.add(
        this.getForwardVector().multiplyScalar(speedDelta)
      );
    }
    if (this.keyStates["KeyS"]) {
      this.playerVelocity.add(
        this.getForwardVector().multiplyScalar(-speedDelta)
      );
    }
    if (this.keyStates["KeyA"]) {
      this.playerVelocity.add(this.getSideVector().multiplyScalar(-speedDelta));
    }
    if (this.keyStates["KeyD"]) {
      this.playerVelocity.add(this.getSideVector().multiplyScalar(speedDelta));
    }
    
    // Jump if the player is on the floor and Space is pressed
    if (this.playerOnFloor && this.keyStates["Space"] && this.spaceIsPressed) {
      window.parent.postMessage("footstep03", "*");
      this.keyStates["Space"] = false;
      this.playerVelocity.y = this.jumpHeight;
    }
  }

  updateHeadBob(deltaTime) {
    if (this.headBobActive) {
      const wavelength = Math.PI * 1.5; // Daha uzun adımlar için artırıldı (Math.PI -> Math.PI * 1.5)
      const nextStep =
        1 + Math.floor(((this.headBobTimer + 0.000001) * 10) / wavelength);
      const nextStepTime = (nextStep * wavelength) / 10;
      this.headBobTimer = Math.min(this.headBobTimer + deltaTime, nextStepTime);
      if (this.headBobTimer == nextStepTime) {
        this.headBobActive = false;
      }
    }
  }

  distanceToTarget(targetPosition, threshold) {
    return targetPosition.distanceTo(this.camera.instance.position) < threshold;
  }

  distanceToDoor() {
    const doorPosition = new Vector3(5.36242, -2.17641, 0.005024);
    return this.distanceToTarget(doorPosition, 5);
  }

  distanceToVase() {
    const vasePosition = new Vector3(-1.59874, -0.957509, -5.78152);
    return this.distanceToTarget(vasePosition, 5);
  }

  updateRaycaster() {
    // Check intersection from camera's view
    this.raycaster.setFromCamera(new Vector2(0, 0), this.camera.instance);
    const intersects = this.raycaster
      .intersectObjects(this.scene.children, true)
      .filter((intersect) => intersect.object.name !== "overlay" && intersect.object.name !== "");

    if (intersects.length) {
      const currentIntersectedObject = intersects[0].object;
      const descriptionNames = [
        "nextButton",
        "prevButton",
        "goToProjectButton",
        "xButton",
      ];
      
      // Next/Prev page button'ları için özel kontrol
      if (currentIntersectedObject.name && (currentIntersectedObject.name.startsWith("nextPageButton_") || currentIntersectedObject.name.startsWith("prevPageButton_"))) {
        this.currentObjectRaycasted = currentIntersectedObject.name;
        this.currentObjectRaycastedData = null;
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        const material = currentIntersectedObject.material;
        // Hover'da daha koyu mor renk
        if (currentIntersectedObject.userData.hoverColor) {
          gsap.to(material.color, {
            r: currentIntersectedObject.userData.hoverColor.r,
            g: currentIntersectedObject.userData.hoverColor.g,
            b: currentIntersectedObject.userData.hoverColor.b,
            duration: 0.1,
            ease: "power1.inOut",
          });
        }
        gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer(currentIntersectedObject.name, null);
        }
        return;
      }

      // Grid'deki resimlere tıklanabilirlik ekle
      if (currentIntersectedObject.name === "gridPainting") {
        this.currentObjectRaycasted = "gridPainting";
        this.currentObjectRaycastedData = {
          ...currentIntersectedObject.userData,
          object: currentIntersectedObject // Store object reference
        };
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        // Hover efekti için resmin scale'ini artır
        if (!currentIntersectedObject.userData.isHovered) {
          currentIntersectedObject.userData.isHovered = true;
          currentIntersectedObject.userData.originalScale = currentIntersectedObject.scale.clone();
          gsap.to(currentIntersectedObject.scale, { 
            x: currentIntersectedObject.userData.originalScale.x * 1.1,
            y: currentIntersectedObject.userData.originalScale.y * 1.1,
            z: currentIntersectedObject.userData.originalScale.z * 1.1,
            duration: 0.2, 
            ease: "power1.out" 
          });
        }
        this.resetButtonOpacity();
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer("gridPainting", this.currentObjectRaycastedData);
        }
      } else if (descriptionNames.includes(currentIntersectedObject.name)) {
        this.currentObjectRaycasted = currentIntersectedObject.name;
        this.currentObjectRaycastedData = null;
        this.dot.classList.add("increase-dot");
        if (this.dot) this.dot.style.display = "block";
        const material = currentIntersectedObject.material;
        // goToProjectButton ve xButton için hover'da opacity'yi 1'e çıkar ve rengi koyu mor yap
        if (currentIntersectedObject.name === "goToProjectButton" || currentIntersectedObject.name === "xButton") {
          gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
          // Hover'da daha koyu mor renk
          if (currentIntersectedObject.userData.hoverColor) {
            gsap.to(material.color, {
              r: currentIntersectedObject.userData.hoverColor.r,
              g: currentIntersectedObject.userData.hoverColor.g,
              b: currentIntersectedObject.userData.hoverColor.b,
              duration: 0.1,
              ease: "power1.inOut",
            });
          }
        } else {
          // Diğer butonlar için sadece opacity'yi 1'e çıkar
          gsap.to(material, { opacity: 1, duration: 0.1, ease: "power1.inOut" });
        }
        // Mobil otomatik seçim timer'ı
        if (this.isMobile) {
          this.updateAutoSelectTimer(currentIntersectedObject.name, null);
        }
      } else if (currentIntersectedObject.parent?.name == "door") {
        if (this.doorTrophyObtained) {
          return;
        }
        if (this.distanceToDoor()) {
          this.dot.classList.add("increase-dot");
          this.currentObjectRaycasted = "door";
        } else {
          this.currentObjectRaycasted = null;

          if (this.dot.classList.contains("increase-dot")) {
            this.dot.classList.remove("increase-dot");
          }
        }
        this.resetGridPaintingHover();
        this.resetButtonOpacity();
      } else if (currentIntersectedObject.parent.name == "vase") {
        if (this.vaseTrophyObtained) {
          return;
        }
        if (this.distanceToVase()) {
          this.dot.classList.add("increase-dot");
          this.currentObjectRaycasted = "vase";
        } else {
          this.currentObjectRaycasted = null;

          if (this.dot.classList.contains("increase-dot")) {
            this.dot.classList.remove("increase-dot");
          }
        }
        this.resetGridPaintingHover();
        this.resetButtonOpacity();
      } else {
        if (this.dot.classList.contains("increase-dot")) {
          this.dot.classList.remove("increase-dot");
        }
        // Grid resimlerinin hover efektini resetle
        this.resetGridPaintingHover();
        this.resetButtonOpacity();
        this.currentObjectRaycasted = null;
        this.currentObjectRaycastedData = null;
        // Mobil timer'ı resetle
        if (this.isMobile) {
          this.resetAutoSelectTimer();
        }
      }
    } else {
      // Grid resimlerinin hover efektini resetle
      this.resetGridPaintingHover();
      this.resetButtonOpacity();
      this.currentObjectRaycasted = null;
      this.currentObjectRaycastedData = null;
      // Mobil timer'ı resetle
      if (this.isMobile) {
        this.resetAutoSelectTimer();
      }
    }
  }
  
  // Mobil otomatik seçim timer yönetimi
  updateAutoSelectTimer(targetName, targetData) {
    // Eğer aynı target üzerindeyse timer'ı artır
    if (this.autoSelectTarget === targetName) {
      // Timer zaten çalışıyor, updateStep'te artırılacak
      return;
    }
    
    // Yeni target, timer'ı başlat
    this.autoSelectTarget = targetName;
    this.autoSelectTimer = 0;
    this.autoSelectTargetData = targetData;
  }
  
  resetAutoSelectTimer() {
    this.autoSelectTarget = null;
    this.autoSelectTimer = 0;
    this.autoSelectTargetData = null;
  }
  
  checkAutoSelect(deltaTime) {
    if (!this.isMobile || !this.autoSelectTarget) {
      return;
    }
    
    // Timer'ı artır (milisaniye cinsinden)
    this.autoSelectTimer += deltaTime * 1000;
    
    // 3 saniye geçtiyse otomatik seç
    if (this.autoSelectTimer >= this.autoSelectDuration) {
      // Mevcut target'ı set et
      this.currentObjectRaycasted = this.autoSelectTarget;
      this.currentObjectRaycastedData = this.autoSelectTargetData;
      
      // Etkileşimi başlat
      if (this.currentObjectRaycasted) {
        this.handleObjectInteraction();
      }
      
      // Timer'ı resetle
      this.resetAutoSelectTimer();
    }
  }

  resetGridPaintingHover() {
    // Tüm grid resimlerinin hover efektini sıfırla
    this.scene.traverse((object) => {
      if (object.name === "gridPainting" && object.userData.isHovered) {
        object.userData.isHovered = false;
        if (object.userData.originalScale) {
          gsap.to(object.scale, { 
            x: object.userData.originalScale.x,
            y: object.userData.originalScale.y,
            z: object.userData.originalScale.z,
            duration: 0.2, 
            ease: "power1.out" 
          });
        }
      }
    });
  }

  resetButtonOpacity() {
    this.scene.children.forEach((object) => {
      if (
        ["nextButton", "prevButton", "goToProjectButton", "xButton"].includes(
          object.name
        ) || (object.name && (object.name.startsWith("nextPageButton_") || object.name.startsWith("prevPageButton_")))
      ) {
        const material = object.material;
        // goToProjectButton, xButton ve sayfa geçiş butonları için userData'da saklanan targetOpacity'ye dön ve normal mor renge dön
        if (object.name === "goToProjectButton" || object.name === "xButton" || (object.name && (object.name.startsWith("nextPageButton_") || object.name.startsWith("prevPageButton_")))) {
          const targetOpacity = object.userData.targetOpacity !== undefined 
            ? object.userData.targetOpacity 
            : 1;
          gsap.to(material, {
            opacity: targetOpacity,
            duration: 0.1,
            ease: "power1.inOut",
          });
          // Normal mor renge dön
          if (object.userData.normalColor) {
            gsap.to(material.color, {
              r: object.userData.normalColor.r,
              g: object.userData.normalColor.g,
              b: object.userData.normalColor.b,
              duration: 0.1,
              ease: "power1.inOut",
            });
          }
        } else {
          gsap.to(material, {
            opacity: 0.5,
            duration: 0.1,
            ease: "power1.inOut",
          });
        }
      }
    });
  }

  // updateOverlayPosition kaldırıldı - pause menu yok

  update() {
    const maxDeltaTime = 0.05;
    const steps = this.STEPS_PER_FRAME;

    const deltaTime = Math.min(maxDeltaTime, this.clock.getDelta()) / steps;

    for (let i = 0; i < steps; i++) {
      this.updateStep(deltaTime);
    }
  }

  updateStep(deltaTime) {
    this.controls(deltaTime);
    this.updatePlayer(deltaTime);
    this.updateHeadBob(deltaTime);
    this.updateRaycaster();
    
    // Mobil otomatik seçim kontrolü
    if (this.isMobile) {
      this.checkAutoSelect(deltaTime);
    }
  }
}
