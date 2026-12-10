/**
 * Configuration de jeu — EYE SEE YOU.
 *
 * Le bloc `export default` REFLÈTE `config_fe_0_0_eye_see_you.json`, produit par
 * le Math SDK (`math/games/0_0_eye_see_you/library/configs/`, voir
 * docs/CONFIGURATION.md §5.1) : RTP, modes de mise, table de gains, symboles de
 * défilement. Il sert l'AFFICHAGE et n'engage aucun payout : le montant d'un
 * gain vient toujours du Book. À régénérer après chaque génération du Math.
 *
 * SQUELETTE : table de gains et rouleaux provisoires (sample `0_0_ways`).
 */

/**
 * Version du FRONTEND, affichée dans les réglages (`GameVersion`). À garder
 * alignée sur `package.json` et à monter à chaque dépôt sur Stake.
 */
export const GAME_VERSION = '0.1.0';

/** Symbole de défilement : un code du jeu (déclaré ici, sans dépendre de `types.ts`). */
type PaddingSymbol = { name: 'H1' | 'H2' | 'H3' | 'H4' | 'L1' | 'L2' | 'L3' | 'L4' | 'W' | 'S' };

export default {
	"providerName": "gogold",
	"gameName": "eye_see_you",
	"gameID": "0_0_eye_see_you",
	"rtp": 0.96,
	"numReels": 5,
	"numRows": [
		5,
		5,
		5,
		5,
		5
	],
	"betModes": {
		"base": {
			"cost": 1.0,
			"feature": true,
			"buyBonus": false,
			"rtp": 0.96,
			"max_win": 50000
		},
		"chance": {
			"cost": 2.0,
			"feature": true,
			"buyBonus": false,
			"rtp": 0.96,
			"max_win": 50000
		},
		"eveil": {
			"cost": 100.0,
			"feature": false,
			"buyBonus": true,
			"rtp": 0.96,
			"max_win": 50000
		},
		"convergence": {
			"cost": 300.0,
			"feature": false,
			"buyBonus": true,
			"rtp": 0.96,
			"max_win": 50000
		},
		"eclipse": {
			"cost": 750.0,
			"feature": false,
			"buyBonus": true,
			"rtp": 0.96,
			"max_win": 50000
		},
		"faceaface": {
			"cost": 2000.0,
			"feature": false,
			"buyBonus": true,
			"rtp": 0.96,
			"max_win": 50000
		}
	},
	"symbols": {
		"H1": {
			"paytable": [
				{
					"5": 10
				},
				{
					"4": 5
				},
				{
					"3": 3
				}
			]
		},
		"H2": {
			"paytable": [
				{
					"5": 8
				},
				{
					"4": 4
				},
				{
					"3": 2
				}
			]
		},
		"H3": {
			"paytable": [
				{
					"5": 5
				},
				{
					"4": 2
				},
				{
					"3": 1
				}
			]
		},
		"H4": {
			"paytable": [
				{
					"5": 3
				},
				{
					"4": 1
				},
				{
					"3": 0.5
				}
			]
		},
		"L1": {
			"paytable": [
				{
					"5": 2
				},
				{
					"4": 0.8
				},
				{
					"3": 0.4
				}
			]
		},
		"L2": {
			"paytable": [
				{
					"5": 1.5
				},
				{
					"4": 0.5
				},
				{
					"3": 0.2
				}
			]
		},
		"L3": {
			"paytable": [
				{
					"5": 1.5
				},
				{
					"4": 0.5
				},
				{
					"3": 0.2
				}
			]
		},
		"L4": {
			"paytable": [
				{
					"5": 1
				},
				{
					"4": 0.3
				},
				{
					"3": 0.1
				}
			]
		},
		"W": {
			"paytable": null,
			"special_properties": [
				"wild"
			]
		},
		"S": {
			"paytable": null,
			"special_properties": [
				"scatter"
			]
		}
	},
	"paddingReels": {
		"basegame": [[{"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}], [{"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}], [{"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}], [{"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}], [{"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}]] as PaddingSymbol[][],
		"freegame": [[{"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}], [{"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "H2"}, {"name": "H2"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}], [{"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "S"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H3"}], [{"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H1"}, {"name": "H1"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "S"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H1"}, {"name": "H1"}, {"name": "L3"}, {"name": "L3"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H1"}, {"name": "H1"}, {"name": "H1"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}], [{"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "L1"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "S"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L3"}, {"name": "H2"}, {"name": "H2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "H2"}, {"name": "H2"}, {"name": "H3"}, {"name": "H3"}, {"name": "L2"}, {"name": "L2"}, {"name": "L1"}, {"name": "L1"}, {"name": "S"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L2"}, {"name": "H1"}, {"name": "H1"}, {"name": "L4"}, {"name": "L4"}, {"name": "L4"}, {"name": "L3"}, {"name": "L3"}, {"name": "L2"}, {"name": "L2"}, {"name": "H3"}, {"name": "H3"}, {"name": "H4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L2"}, {"name": "L2"}, {"name": "L3"}, {"name": "L3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}, {"name": "H3"}, {"name": "H3"}, {"name": "L4"}, {"name": "L4"}, {"name": "H4"}, {"name": "H4"}, {"name": "L1"}, {"name": "L1"}]] as PaddingSymbol[][]
	}
};
