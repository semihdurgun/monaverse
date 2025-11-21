import Experience from "./Experience.js";

export default class Trophy {
  constructor() {
    this.experience = new Experience();
    this.resources = this.experience.resources;
    this.scene = this.experience.scene;
    this.trophy = document.getElementById("trophy");
    this.trophyLogo = document.getElementById("trophy_logo");
    this.trophyText = document.getElementById("trophyText");
    this.subtrophyText = document.getElementById("subtrophyText");
    this.icon = document.querySelector(".icono");
    this.numTimer = null;
    this.trophyQueue = [];
    this.totalTrophies = 0;
    
    // Trophy collection panel
    this.trophyCollection = document.getElementById("trophy-collection");
    this.trophyGrid = document.getElementById("trophy-grid");
    this.trophyCount = document.getElementById("trophy-count");
    this.closeButton = document.getElementById("close-trophy-collection");
    
    // Track earned trophies
    this.earnedTrophies = {
      nextButton: false,
      prevButton: false,
      vase: false,
      door: false,
      visit: false,
      canvas: false,
      platinum: false,
    };
    
    // Track clicked tags for canvas explorer trophy (6 different tags)
    this.clickedTags = new Set();
    
    // Load saved trophies from localStorage
    this.loadTrophies();
    
    // Initialize trophy collection UI when resources are ready
    this.trophyCollectionInitialized = false;
    if (this.resources && this.resources.items) {
      // Check if resources are already loaded
      const hasResources = Object.keys(this.resources.items).length > 0;
      if (hasResources) {
        this.initTrophyCollection();
        this.trophyCollectionInitialized = true;
      } else {
        // Wait for resources to load
        if (this.resources.on) {
          this.resources.on("end", () => {
            if (!this.trophyCollectionInitialized) {
              this.initTrophyCollection();
              this.trophyCollectionInitialized = true;
            }
          });
        }
      }
    }
    
    // Close button event
    if (this.closeButton) {
      this.closeButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.hideTrophyCollection();
        // Exit pointer lock if active
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
      });
    }
    
    // Close on ESC key
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.trophyCollection.classList.contains("visible")) {
        this.hideTrophyCollection();
      }
    });
  }

  showTrophy(trophyID, type) {
    if (this.numTimer) {
      this.trophyQueue.push({ trophyID, type });
      return;
    }
    
    // Track earned trophy
    if (this.earnedTrophies.hasOwnProperty(trophyID)) {
      this.earnedTrophies[trophyID] = true;
      this.saveTrophies();
      this.updateTrophyCollection();
    }
    
    switch (trophyID) {
      case "nextButton":
        this.trophyText.innerText = "First step forward";
        this.trophyLogo.src = this.resources.items.nextTrophy.image.src;
        break;
      case "prevButton":
        this.trophyText.innerText = "First step backward";
        this.trophyLogo.src = this.resources.items.prevTrophy.image.src;
        break;
      case "vase":
        this.trophyText.innerText = "Rule breaker";
        this.trophyLogo.src = this.resources.items.doNotTouchTrophy.image.src;
        break;
      case "door":
        this.trophyText.innerText = "There is no escape";
        this.trophyLogo.src = this.resources.items.doorTrophy.image.src;
        break;
      case "visit":
        this.trophyText.innerText = "Explorer";
        // Use a default trophy icon or create one for visit
        this.trophyLogo.src = this.resources.items.nextTrophy?.image?.src || "";
        break;
      case "canvas":
        this.trophyText.innerText = "Canvas explorer";
        this.trophyLogo.src = this.resources.items.canvasTrophy.image.src;
        break;
      case "Platinum":
        this.trophyText.innerText = "Collector";
        this.trophyLogo.src = this.resources.items.platinumTrophy.image.src;
        // Track platinum trophy with lowercase key
        if (this.earnedTrophies.hasOwnProperty("platinum")) {
          this.earnedTrophies.platinum = true;
          this.saveTrophies();
          this.updateTrophyCollection();
        }
        break;
    }

    switch (type) {
      case "gold":
        this.icon.src = this.resources.items.trophyGold.image.src;
        break;
      case "silver":
        this.icon.src = this.resources.items.trophySilver.image.src;
        break;
      case "bronze":
        this.icon.src = this.resources.items.trophyBronze.image.src;
        break;
      case "platinum":
        this.icon.src = this.resources.items.trophyPlatinum.image.src;
    }

    // Update subtitle with hint to press T
    if (this.subtrophyText) {
      this.subtrophyText.innerText = "Trophy earned! Press T to view collection";
    }
    
    type == "platinum"
      ? window.parent.postMessage("trophy_platinum", "*")
      : window.parent.postMessage("trophy", "*");
    this.numTimer = setTimeout(() => {
      this.hideTrophy();
    }, 3000);
    this.trophy.style.display = "block";
    this.trophy.style.animation = "slideIn 0.5s forwards";
    this.totalTrophies++;
    if (this.totalTrophies == 6) {
      this.showTrophy("Platinum", "platinum");
    }
  }

  hideTrophy() {
    this.trophy.style.animation = "slideOut 0.5s forwards";
    setTimeout(() => {
      this.trophy.style.display = "none";
      clearTimeout(this.numTimer);
      this.numTimer = null;
      if (this.trophyQueue.length) {
        const nextTrophy = this.trophyQueue.shift();
        this.showTrophy(nextTrophy.trophyID, nextTrophy.type);
      }
    }, 500);
  }

  // Load trophies from localStorage
  loadTrophies() {
    const saved = localStorage.getItem("earnedTrophies");
    if (saved) {
      try {
        this.earnedTrophies = { ...this.earnedTrophies, ...JSON.parse(saved) };
        // Count total trophies
        this.totalTrophies = Object.values(this.earnedTrophies).filter(v => v === true).length;
        if (this.totalTrophies > 7) this.totalTrophies = 7;
      } catch (e) {
        console.error("Error loading trophies:", e);
      }
    }
  }

  // Save trophies to localStorage
  saveTrophies() {
    try {
      localStorage.setItem("earnedTrophies", JSON.stringify(this.earnedTrophies));
    } catch (e) {
      console.error("Error saving trophies:", e);
    }
  }

  // Initialize trophy collection UI
  initTrophyCollection() {
    if (!this.trophyGrid) return;
    
    const trophyList = [
      { id: "nextButton", name: "First step forward", type: "bronze" },
      { id: "prevButton", name: "First step backward", type: "bronze" },
      { id: "vase", name: "Rule breaker", type: "silver" },
      { id: "door", name: "There is no escape", type: "silver" },
      { id: "visit", name: "Explorer", type: "bronze" },
      { id: "canvas", name: "Canvas explorer", type: "gold" },
      { id: "platinum", name: "Collector", type: "platinum" },
    ];

    this.trophyGrid.innerHTML = "";
    
    trophyList.forEach((trophy) => {
      const trophyItem = document.createElement("div");
      trophyItem.className = `trophy-item ${this.earnedTrophies[trophy.id] ? "earned" : "locked"}`;
      
      // Get trophy icon
      let iconSrc = "";
      switch (trophy.id) {
        case "nextButton":
          iconSrc = this.resources.items.nextTrophy?.image?.src || "";
          break;
        case "prevButton":
          iconSrc = this.resources.items.prevTrophy?.image?.src || "";
          break;
        case "vase":
          iconSrc = this.resources.items.doNotTouchTrophy?.image?.src || "";
          break;
        case "door":
          iconSrc = this.resources.items.doorTrophy?.image?.src || "";
          break;
        case "visit":
          // Use nextTrophy icon for visit
          iconSrc = this.resources.items.nextTrophy?.image?.src || "";
          break;
        case "canvas":
          iconSrc = this.resources.items.canvasTrophy?.image?.src || "";
          break;
        case "platinum":
          iconSrc = this.resources.items.platinumTrophy?.image?.src || "";
          break;
      }
      
      // Get type icon
      let typeIconSrc = "";
      switch (trophy.type) {
        case "gold":
          typeIconSrc = this.resources.items.trophyGold?.image?.src || "";
          break;
        case "silver":
          typeIconSrc = this.resources.items.trophySilver?.image?.src || "";
          break;
        case "bronze":
          typeIconSrc = this.resources.items.trophyBronze?.image?.src || "";
          break;
        case "platinum":
          typeIconSrc = this.resources.items.trophyPlatinum?.image?.src || "";
          break;
      }
      
      trophyItem.innerHTML = `
        ${iconSrc ? `<img src="${iconSrc}" alt="${trophy.name}" class="trophy-item-icon">` : ""}
        ${typeIconSrc ? `<img src="${typeIconSrc}" alt="${trophy.type}" class="trophy-item-type">` : ""}
        <div class="trophy-item-name">${trophy.name}</div>
        <div class="trophy-item-status">${this.earnedTrophies[trophy.id] ? "Earned" : "Locked"}</div>
      `;
      
      this.trophyGrid.appendChild(trophyItem);
    });
    
    this.updateTrophyCount();
  }

  // Update trophy collection UI
  updateTrophyCollection() {
    if (!this.trophyGrid) return;
    
    const trophyItems = this.trophyGrid.querySelectorAll(".trophy-item");
    const trophyList = ["nextButton", "prevButton", "vase", "door", "visit", "canvas", "platinum"];
    
    trophyItems.forEach((item, index) => {
      const trophyId = trophyList[index];
      if (this.earnedTrophies[trophyId]) {
        item.classList.remove("locked");
        item.classList.add("earned");
        const status = item.querySelector(".trophy-item-status");
        if (status) status.textContent = "Earned";
      }
    });
    
    this.updateTrophyCount();
  }

  // Update trophy count display
  updateTrophyCount() {
    if (!this.trophyCount) return;
    const earnedCount = Object.values(this.earnedTrophies).filter(v => v === true).length;
    const maxCount = 6; // 6 regular trophies (platinum is bonus)
    this.trophyCount.textContent = `${Math.min(earnedCount, maxCount)} / ${maxCount}`;
  }
  
  // Track tag click for canvas explorer trophy
  trackTagClick(tag) {
    if (!tag || this.earnedTrophies.canvas) {
      return;
    }
    
    const previousSize = this.clickedTags.size;
    this.clickedTags.add(tag);
    const newSize = this.clickedTags.size;
    
    // Check if clicked 6 different tags
    if (this.clickedTags.size >= 6) {
      if (!this.earnedTrophies.canvas) {
        this.earnedTrophies.canvas = true;
        this.saveTrophies();
        this.updateTrophyCollection();
        this.showTrophy("canvas", "gold");
      }
    } else {
    }
  }

  // Show trophy collection panel
  showTrophyCollection() {
    if (!this.trophyCollection) return;
    
    // Initialize if not already done
    if (!this.trophyCollectionInitialized) {
      this.initTrophyCollection();
      this.trophyCollectionInitialized = true;
    }
    
    this.updateTrophyCollection();
    this.trophyCollection.classList.add("visible");
  }

  // Hide trophy collection panel
  hideTrophyCollection() {
    if (!this.trophyCollection) return;
    this.trophyCollection.classList.remove("visible");
    
    // If pointer lock was exited, try to reacquire it after a short delay
    if (!document.pointerLockElement) {
      setTimeout(() => {
        // Only request pointer lock if modal is closed
        if (!this.trophyCollection.classList.contains("visible")) {
          document.body.requestPointerLock();
        }
      }, 100);
    }
  }

  // Toggle trophy collection panel
  toggleTrophyCollection() {
    if (this.trophyCollection.classList.contains("visible")) {
      this.hideTrophyCollection();
    } else {
      this.showTrophyCollection();
    }
  }
}
