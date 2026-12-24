// 工坊裡東西擺在哪。3D 場景和工坊畫面（鐵砧上的火星、燒紅的鐵）用同一份。單位公尺。
/** 焰華的站位。 */
export const smith = { x: -2.9, z: 0, tall: 2.4 } as const;
/** 鐵砧：左右中心，以及砧面高度。要對上打鐵動作敲到的那一點（前方 0.84、離地 1.04）。 */
export const anvil = { x: smith.x + .98, z: -.06, top: 1.02 } as const;
/** 換好劍的夥伴走到哪裡給你看。 */
export const showcase = { x: -.35, z: -.35 } as const;
