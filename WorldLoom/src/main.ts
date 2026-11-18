import Phaser from 'phaser'
import './style.css'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'WorldLoom',
  width: 320,
  height: 256,
  backgroundColor: '#171923',
  pixelArt: true
})
