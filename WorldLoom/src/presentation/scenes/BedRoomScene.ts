import { Player } from "../../domain/Player"

export class BedRoomScene extends Phaser.Scene { 
    static sceneName = "bedroom"

    private cursor!: Phaser.Types.Input.Keyboard.CursorKeys
    private player: Player = new Player(0, 0)

    private playerObj!: Phaser.GameObjects.Rectangle

    TILE_SIZE = 32
    ROOM = [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ]

    constructor() { 
        super(BedRoomScene.sceneName)
    }

    create() { 
        this.player = this.add.rectangle(
            this.player.x * this.TILE_SIZE + this.TILE_SIZE / 2,
            this.player.y * this.TILE_SIZE + this.TILE_SIZE / 2,
            20,
            24,
            0x55aaff
        )

        this.cursor = this.input.keyboard!.createCursorKeys()
    }

    update(time: number, delta: number): void {
        
    }
}