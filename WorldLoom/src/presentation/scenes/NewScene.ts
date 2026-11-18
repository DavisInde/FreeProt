import { BedRoomScene } from "./BedRoomScene"

export class NewScene extends Phaser.Scene { 
    constructor() { 
        super("New")
    }

    create() { 
        this.scene.start(BedRoomScene.sceneName)
    }
}