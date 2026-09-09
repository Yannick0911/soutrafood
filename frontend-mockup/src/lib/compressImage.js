// Compression d'image côté client avant upload (redimensionnement + JPEG 60%),
// portée telle quelle depuis l'ancien frontend (index.html/business.html/profile.html).
export default function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target.result
      img.onload = () => {
        const MAX_WIDTH = 800
        let width = img.width
        let height = img.height

        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width
          width = MAX_WIDTH
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)

        resolve(canvas.toDataURL('image/jpeg', 0.6))
      }
      img.onerror = reject
    }
    reader.onerror = reject
  })
}
