import { ref } from 'vue'

export function use3DTilt(options = {}) {
  const maxTilt = options.maxTilt || 12 // maximum tilt angle in degrees
  const perspective = options.perspective || 1000 // perspective in px
  const scale = options.scale || 1.03 // scale on hover
  const glare = options.glare !== false // enable glare by default

  const cardRef = ref(null)
  const transformStyle = ref('')
  const glareStyle = ref({ opacity: 0, background: '' })
  const isHovered = ref(false)

  function handleMouseMove(e) {
    if (!cardRef.value) return
    const rect = cardRef.value.getBoundingClientRect()
    const width = rect.width
    const height = rect.height

    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top

    // Calculate normalized position between -1 and 1
    const xPct = (mouseX / width - 0.5) * 2
    const yPct = (mouseY / height - 0.5) * 2

    const rotateX = (-yPct * maxTilt).toFixed(2)
    const rotateY = (xPct * maxTilt).toFixed(2)

    transformStyle.value = `perspective(${perspective}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(${scale}, ${scale}, ${scale})`

    if (glare) {
      const glareX = ((mouseX / width) * 100).toFixed(1)
      const glareY = ((mouseY / height) * 100).toFixed(1)
      glareStyle.value = {
        opacity: 0.6,
        background: `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.35) 0%, rgba(190, 234, 78, 0.15) 30%, transparent 70%)`,
      }
    }
  }

  function handleMouseEnter() {
    isHovered.value = true
  }

  function handleMouseLeave() {
    isHovered.value = false
    transformStyle.value = `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`
    if (glare) {
      glareStyle.value = { opacity: 0, background: '' }
    }
  }

  return {
    cardRef,
    transformStyle,
    glareStyle,
    isHovered,
    handleMouseMove,
    handleMouseEnter,
    handleMouseLeave,
  }
}
