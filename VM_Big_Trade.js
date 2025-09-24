const predef = require("./tools/predef");
const { px, du, op } = require('./tools/graphics');

class barResBigTrades {
    init() {
        this.maxVol = 0;
    }

    map(d) {
        const volCircles = {
            tag: "Container",
            key: 'circs',
            global: false,
            children: [],
        };

        const textContainer = {
            tag: 'Container',
            key: 'textContainer',
            children: [],
        };

        const profiles = d.profile();
        const combinedProfs = {};

        const modifiedSize = this.contractInfo.tickSize * this.props.priceLevelsPerBar;
        let last, barInit;

        // Group by price bucket
        profiles
            .sort((a, b) => a.price - b.price)
            .forEach(({ price, vol, bidVol, askVol }) => {
                if (!barInit) barInit = price;
                if (last && last >= barInit + modifiedSize) {
                    barInit = price;
                }
                if (last && last <= barInit + modifiedSize) {
                    let item = combinedProfs[barInit.toFixed(7).toString()];
                    if (!item) {
                        item = { vol: 0, askVol: 0, bidVol: 0 };
                        item.price = barInit;
                        combinedProfs[barInit.toFixed(7).toString()] = item;
                    }
                    item.askVol += askVol;
                    item.bidVol += bidVol;
                    item.vol += vol;
                }
                last = price;
            });

        // Find largest volume (for scaling)
        this.maxVol = Object.values(combinedProfs)
            .map(({ vol }) => vol)
            .reduce((a, b) => Math.max(a, b), this.maxVol);

        const volThreshold = this.props.RthVolThreshold;

        Object.values(combinedProfs).forEach(({ vol, bidVol, askVol, price }) => {
            if (vol < volThreshold) return; // ignore small trades

            const fontSize = 9;
            const xOffset = 0.02;

            const textPt = {
                x: op(du(d.index()), '-', du(xOffset)),
                y: du(price + modifiedSize / 2),
            };

            const ctrPt = {
                x: op(du(d.index()), '-', du(xOffset)),
                y: du(price + modifiedSize / 2),
            };

            const minR = 8;
            const maxR = this.props.MaxBubbleSize;
            const minI = volThreshold;
            const maxI = this.maxVol + (this.maxVol / 2.15);

            // Scale bubble size
            const radiusScale = Math.min(
                ((vol - minI) / (maxI - minI)) * (maxR - minR) + minR,
                maxR
            );

            // Decide bubble color
            let color = '#999999';
            if (askVol > bidVol) {
                color = this.props.positiveTradeColor; // big buys
            } else if (bidVol > askVol) {
                color = this.props.negativeTradeColor; // big sells
            }

            // Add circle
            volCircles.children.push({
                tag: "Shapes",
                key: `bar${d.index()}${price}`,
                primitives: [
                    {
                        tag: 'Circle',
                        radius: radiusScale,
                        center: ctrPt,
                    }
                ],
                fillStyle: {
                    color: color,
                    opacity: this.props.BubbleOpacity,
                }
            });

            // Add text label
            textContainer.children.push({
                tag: 'Text',
                key: `${d.index()}${price}`,
                text: this.props.EnableTextLabels ? `${vol}` : undefined,
                point: textPt,
                style: { fontSize, fill: '#ffffff' },
                textAlignment: 'centerMiddle'
            });
        });

        return {
            graphics: {
                items: [
                    volCircles,
                    textContainer,
                ]
            }
        };
    }
}

module.exports = {
    inputType: 'bars',
    name: "BigTradesBubbles",
    description: "Plots bubbles at price levels where large trades occurred",
    calculator: barResBigTrades,
    params: {
        positiveTradeColor: predef.paramSpecs.color('#00ff00'), // green = buy
        negativeTradeColor: predef.paramSpecs.color('#ff0000'), // red = sell
        EnableTextLabels: predef.paramSpecs.bool(true),
        RthVolThreshold: predef.paramSpecs.number(250, 1, 0), // min trade size
        priceLevelsPerBar: predef.paramSpecs.number(6, 1, 1),
        BubbleOpacity: predef.paramSpecs.number(35, 1, 0),
        MaxBubbleSize: predef.paramSpecs.number(35, 1, 0),
    },
    tags: ["Orderflow", "Volume"],
    schemeStyles: predef.styles.solidLine("#000"),
    requirements: {
        volumeProfiles: true,
    },
};
