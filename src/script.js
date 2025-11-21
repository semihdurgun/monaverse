import './style.css'
import Experience from './Experience/Experience.js'

window.experience = new Experience({
    targetElement: document.querySelector('.experience')
})

// Mobil için instructions güncelle
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || 
                (window.innerWidth <= 768 && 'ontouchstart' in window);
const instructionsText = document.getElementById('instructions-text');
if (instructionsText) {
    if (isMobile) {
        instructionsText.textContent = 'Use joystick to move, right side to look around, tap to interact';
    } else {
        instructionsText.textContent = 'Use WASD to move and mouse to interact';
    }
}

// Mobil kontrolleri göster/gizle
const mobileControls = document.getElementById('mobile-controls');
if (mobileControls) {
    if (isMobile) {
        mobileControls.style.display = 'block';
    } else {
        mobileControls.style.display = 'none';
    }
}

