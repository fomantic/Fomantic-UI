/*!
 * # Fomantic-UI - Slider
 * https://github.com/fomantic/Fomantic-UI/
 *
 *
 * Released under the MIT license
 * https://opensource.org/licenses/MIT
 *
 */

(function ($, window, document) {
    'use strict';

    function isFunction(obj) {
        return typeof obj === 'function' && typeof obj.nodeType !== 'number';
    }

    window = window !== undefined && window.Math === Math
        ? window
        : globalThis;

    $.fn.slider = function (...args) {
        const $allModules = $(this);
        const $document = $(document);
        const $window = $(window);

        let time = Date.now();
        let performance = [];

        const parameters = args[0];
        const methodInvoked = typeof parameters === 'string';
        const queryArguments = args.slice(1);

        const SINGLE_STEP = 1;
        const BIG_STEP = 2;
        const NO_STEP = 0;
        const SINGLE_BACKSTEP = -1;
        const BIG_BACKSTEP = -2;

        // Used to manage document bound events.
        // Use this so that we can distinguish between which document events are bound to which range.
        let currentRange = 0;

        let returnedValue;

        $allModules.each(function () {
            const settings = $.isPlainObject(parameters)
                ? $.extend(true, {}, $.fn.slider.settings, parameters)
                : $.extend({}, $.fn.slider.settings);

            const className = settings.className;
            const metadata = settings.metadata;
            const namespace = settings.namespace;
            const error = settings.error;
            const keys = settings.keys;
            const interpretLabel = settings.interpretLabel;

            let isHover = false;
            const eventNamespace = '.' + namespace;
            const moduleNamespace = 'module-' + namespace;

            const $module = $(this);
            let $currThumb;
            let touchIdentifier;
            let $thumb;
            let $secondThumb;
            let $track;
            let $trackFill;
            let $labels;

            const element = this;
            let instance = $module.data(moduleNamespace);

            let documentEventID;

            let value;
            let position;
            let secondPos;
            let offset;
            let gapRatio = 1;
            let previousValue;

            let initialPosition;
            let initialLoad;

            const module = {

                initialize: function () {
                    module.debug('Initializing slider', settings);
                    initialLoad = true;

                    currentRange += 1;
                    documentEventID = currentRange;

                    module.setup.layout();
                    module.setup.labels();

                    module.bind.events();

                    module.read.metadata();
                    module.read.settings();

                    initialLoad = false;
                    module.instantiate();
                },

                instantiate: function () {
                    module.verbose('Storing instance of slider', module);
                    instance = module;
                    $module
                        .data(moduleNamespace, module);
                },

                destroy: function () {
                    module.verbose('Destroying previous slider for', $module);
                    clearInterval(instance.interval);
                    module.unbind.events();
                    module.unbind.slidingEvents();
                    delete module.cache;
                    $module.removeData(moduleNamespace);
                    instance = undefined;
                },

                setup: {
                    layout: function () {
                        if ($module.attr('tabindex') === undefined) {
                            $module.attr('tabindex', 0);
                        }
                        if ($module.find('.inner').length === 0) {
                            $module.append('<div class="inner">'
                                + '<div class="track"></div>'
                                + '<div class="track-fill"></div>'
                                + '<div class="thumb"></div>'
                                + '</div>');
                        }
                        module.clear.cache();
                        $thumb = $module.find('.thumb:not(.second)');
                        if (settings.showThumbTooltip) {
                            $thumb
                                .attr('data-position', settings.tooltipConfig.position)
                                .attr('data-variation', settings.tooltipConfig.variation);
                        }
                        $currThumb = $thumb;
                        if (module.is.range()) {
                            if ($module.find('.thumb.second').length === 0) {
                                $module.find('.inner').append('<div class="thumb second"></div>');
                            }
                            $secondThumb = $module.find('.thumb.second');
                            if (settings.showThumbTooltip) {
                                $secondThumb
                                    .attr('data-position', settings.tooltipConfig.position)
                                    .attr('data-variation', settings.tooltipConfig.variation);
                            }
                        }
                        $track = $module.find('.track');
                        $trackFill = $module.find('.track-fill');
                        offset = $thumb.width() / 2;
                    },
                    labels: function () {
                        if (module.is.labeled()) {
                            $labels = $module.find('.labels:not(.auto)');
                            if ($labels.length > 0) {
                                module.setup.customLabel();
                            } else {
                                module.setup.autoLabel();
                            }

                            if (settings.highlightRange) {
                                $labels.addClass(className.active);
                            }

                            if (settings.showLabelTicks) {
                                $module.addClass(className.ticked);
                            } else if ($module.hasClass(className.ticked)) {
                                settings.showLabelTicks = 'always';
                            }
                        }
                    },
                    customLabel: function () {
                        const $children = $labels.find('.label');
                        const numChildren = $children.length;
                        const min = module.get.min();
                        const max = module.get.max();
                        let ratio;
                        $children.each(function (index) {
                            const $child = $(this);
                            let attrValue = $child.attr('data-value');
                            if (attrValue) {
                                attrValue = attrValue > max
                                    ? max
                                    : Math.max(attrValue, min);
                                ratio = (attrValue - min) / (max - min);
                            } else {
                                ratio = (index + 1) / (numChildren + 1);
                            }
                            module.update.labelPosition(ratio, $(this));
                        });
                    },
                    autoLabel: function () {
                        $labels = $module.find('.labels');
                        if ($labels.length > 0) {
                            $labels.empty();
                        } else {
                            $labels = $module.append('<ul class="auto labels"></ul>').find('.labels');
                        }
                        const step = module.get.step();
                        const len = module.get.numLabels();
                        const ignoreLabels = len - (settings.autoAdjustLabels !== 'fixed' ? 0 : module.get.max().toString().length + 4);
                        for (let i = 0; i <= len; i++) {
                            const stepValue = module.get.gridValue(i * (step === 0 ? 1 : step), step !== 0 ? i : undefined);
                            const labelText = module.get.label(i, stepValue);
                            const showLabel = settings.restrictedLabels.length === 0 || settings.restrictedLabels.includes(labelText);
                            const $label = labelText !== '' && (showLabel || settings.showLabelTicks === 'always')
                                ? ((!(i % module.get.gapRatio()) && i < ignoreLabels) || i === len
                                    ? $('<li/>', { class: className.label, 'data-value': stepValue, html: showLabel ? labelText : '' })
                                    : $('<li/>', { class: 'halftick label', 'data-value': stepValue }))
                                : null;
                            const ratio = i / len;
                            if ($label) {
                                module.update.labelPosition(ratio, $label);
                                $labels.append($label);
                            }
                        }
                    },
                },

                bind: {
                    events: function () {
                        module.bind.globalKeyboardEvents();
                        module.bind.keyboardEvents();
                        module.bind.mouseEvents();
                        if (settings.autoAdjustLabels) {
                            module.bind.windowEvents();
                        }
                    },
                    keyboardEvents: function () {
                        module.verbose('Binding keyboard events');
                        $module.on('keydown' + eventNamespace, module.event.keydown);
                    },
                    globalKeyboardEvents: function () {
                        $document.on('keydown' + eventNamespace + documentEventID, module.event.activateFocus);
                    },
                    mouseEvents: function () {
                        module.verbose('Binding mouse and touch events');
                        $module.find('.track, .thumb, .inner').on('mousedown' + eventNamespace, function (event) {
                            event.stopImmediatePropagation();
                            event.preventDefault();
                            module.event.down(event);
                        });
                        $module.on('mousedown' + eventNamespace, module.event.down);
                        $module.on('mouseenter' + eventNamespace, function (event) {
                            isHover = true;
                        });
                        $module.on('mouseleave' + eventNamespace, function (event) {
                            isHover = false;
                        });
                        // All touch events are invoked on the element where the touch *started*. Thus, we can bind them all
                        // on the thumb(s) and don't need to worry about interference with other components, i.e., no dynamic binding
                        // and unbinding required.
                        $module.find('.thumb')
                            .on('touchstart' + eventNamespace, module.event.touchDown)
                            .on('touchmove' + eventNamespace, module.event.move)
                            .on('touchend' + eventNamespace, module.event.up)
                            .on('touchcancel' + eventNamespace, module.event.touchCancel);
                    },
                    slidingEvents: function () {
                        // these don't need the identifier because we only ever want one of them to be registered with the document
                        module.verbose('Binding page wide events while handle is being draged');
                        $document.on('mousemove' + eventNamespace, module.event.move);
                        $document.on('mouseup' + eventNamespace, module.event.up);
                    },
                    windowEvents: function () {
                        $window.on('resize' + eventNamespace, module.event.resize);
                    },
                },

                unbind: {
                    events: function () {
                        $module.find('.track, .thumb, .inner').off('mousedown' + eventNamespace);
                        $module.off('mousedown' + eventNamespace);
                        $module.off('mouseenter' + eventNamespace);
                        $module.off('mouseleave' + eventNamespace);
                        $module.find('.thumb')
                            .off('touchstart' + eventNamespace)
                            .off('touchmove' + eventNamespace)
                            .off('touchend' + eventNamespace)
                            .off('touchcancel' + eventNamespace);
                        $module.off('keydown' + eventNamespace);
                        $module.off('focusout' + eventNamespace);
                        $document.off('keydown' + eventNamespace + documentEventID, module.event.activateFocus);
                        $window.off('resize' + eventNamespace);
                    },
                    slidingEvents: function () {
                        $document.off('mousemove' + eventNamespace);
                        $document.off('mouseup' + eventNamespace);
                    },
                },

                event: {
                    down: function (event) {
                        event.preventDefault();
                        if (module.is.range()) {
                            const eventPos = module.determine.eventPos(event);
                            const newPos = module.determine.pos(eventPos);
                            // Special handling if range mode and both thumbs have the same value
                            if (settings.preventCrossover && module.is.range() && module.thumbVal === module.secondThumbVal) {
                                initialPosition = newPos;
                                $currThumb = undefined;
                            } else {
                                $currThumb = module.determine.closestThumb(newPos);
                            }
                            if (previousValue === undefined) {
                                previousValue = module.get.currentThumbValue();
                            }
                        } else if (previousValue === undefined) {
                            previousValue = module.get.value();
                        }

                        if (!module.is.disabled()) {
                            module.bind.slidingEvents();
                        }
                    },
                    touchDown: function (event) {
                        event.preventDefault(); // disable mouse emulation and touch-scrolling
                        event.stopImmediatePropagation();
                        if (touchIdentifier !== undefined) {
                            // ignore multiple touches on the same slider --
                            // we cannot handle changing both thumbs at once due to shared state
                            return;
                        }
                        $currThumb = $(event.target);
                        const touchEvent = event.touches ? event : event.originalEvent;
                        touchIdentifier = touchEvent.targetTouches[0].identifier;
                        if (previousValue === undefined) {
                            previousValue = module.get.currentThumbValue();
                        }
                    },
                    move: function (event) {
                        if (event.type === 'mousemove') {
                            event.preventDefault(); // prevent text selection etc.
                        }
                        if (module.is.disabled()) {
                            // touch events are always bound, so we need to prevent touch-sliding on disabled sliders here
                            return;
                        }
                        let value = module.determine.valueFromEvent(event);
                        if (event.type === 'mousemove' && $currThumb === undefined) {
                            const eventPos = module.determine.eventPos(event);
                            const newPos = module.determine.pos(eventPos);
                            $currThumb = initialPosition > newPos ? $thumb : $secondThumb;
                        }
                        if (module.is.range() && (settings.minRange || settings.maxRange)) {
                            const currentRangeDiff = module.get.currentRangeDiff(value);
                            const isSecondThumb = $currThumb.hasClass('second');
                            if ((settings.minRange && currentRangeDiff < settings.minRange)
                                || (settings.maxRange && currentRangeDiff > settings.maxRange)
                                || (settings.preventCrossover && !isSecondThumb && value > module.secondThumbVal)
                                || (settings.preventCrossover && isSecondThumb && value < module.thumbVal)
                            ) {
                                return;
                            }
                        }
                        if (module.get.step() === 0 || module.is.smooth()) {
                            let thumbVal = module.thumbVal;
                            let secondThumbVal = module.secondThumbVal;
                            let thumbSmoothVal = module.determine.smoothValueFromEvent(event);
                            if (!$currThumb.hasClass('second')) {
                                if (settings.preventCrossover && module.is.range()) {
                                    value = Math.min(secondThumbVal, value);
                                    thumbSmoothVal = Math.min(secondThumbVal, thumbSmoothVal);
                                }
                                thumbVal = value;
                            } else {
                                if (settings.preventCrossover && module.is.range()) {
                                    value = Math.max(thumbVal, value);
                                    thumbSmoothVal = Math.max(thumbVal, thumbSmoothVal);
                                }
                                secondThumbVal = value;
                            }
                            value = Math.abs(thumbVal - (secondThumbVal || 0));
                            module.update.position(thumbSmoothVal);
                            settings.onMove.call(element, value, thumbVal, secondThumbVal);
                        } else {
                            module.update.value(value, function (value, thumbVal, secondThumbVal) {
                                settings.onMove.call(element, value, thumbVal, secondThumbVal);
                            });
                        }
                    },
                    up: function (event) {
                        event.preventDefault();
                        if (module.is.disabled()) {
                            // touch events are always bound, so we need to prevent touch-sliding on disabled sliders here
                            return;
                        }
                        let value = module.determine.valueFromEvent(event);
                        if (module.is.range() && (settings.minRange || settings.maxRange)) {
                            if ($currThumb === undefined) {
                                $currThumb = value <= module.get.currentThumbValue() ? $thumb : $secondThumb;
                            }
                            const currentRangeDiff = module.get.currentRangeDiff(value);
                            if (settings.minRange && currentRangeDiff < settings.minRange) {
                                value = module.get.edgeValue(value, settings.minRange);
                            } else if (settings.maxRange && currentRangeDiff > settings.maxRange) {
                                value = module.get.edgeValue(value, settings.maxRange);
                            }
                        }
                        module.set.value(value);
                        module.unbind.slidingEvents();
                        touchIdentifier = undefined;
                        if (previousValue !== undefined) {
                            previousValue = undefined;
                        }
                    },
                    touchCancel: function (event) {
                        event.preventDefault();
                        touchIdentifier = undefined;
                        if (previousValue !== undefined) {
                            module.update.value(previousValue);
                            previousValue = undefined;
                        }
                    },
                    keydown: function (event, first) {
                        if (module.is.disabled()) {
                            return;
                        }
                        if (settings.preventCrossover && module.is.range() && module.thumbVal === module.secondThumbVal) {
                            $currThumb = undefined;
                        }
                        if (module.is.focused()) {
                            $document.trigger(event);
                        }
                        if (first || module.is.focused()) {
                            const step = module.determine.keyMovement(event);
                            if (step !== NO_STEP) {
                                event.preventDefault();
                                switch (step) {
                                    case SINGLE_STEP: {
                                        module.takeStep();

                                        break;
                                    }
                                    case BIG_STEP: {
                                        module.takeStep(module.get.multiplier());

                                        break;
                                    }
                                    case SINGLE_BACKSTEP: {
                                        module.backStep();

                                        break;
                                    }
                                    case BIG_BACKSTEP: {
                                        module.backStep(module.get.multiplier());

                                        break;
                                    }
                                    // no default
                                }
                            }
                        }
                    },
                    activateFocus: function (event) {
                        if (!module.is.disabled() && !module.is.focused() && module.is.hover() && module.determine.keyMovement(event) !== NO_STEP) {
                            event.preventDefault();
                            module.event.keydown(event, true);
                            $module.trigger('focus');
                        }
                    },
                    resize: function (_event) {
                        // To avoid a useless performance cost, we only call the label refresh when its necessary
                        if (gapRatio !== module.get.gapRatio()) {
                            module.resync();
                            gapRatio = module.get.gapRatio();
                        }
                    },
                },

                clear: {
                    cache: function () {
                        module.cache = {};
                    },
                },

                resync: function () {
                    module.verbose('Re-syncing thumb position based on value');
                    module.setup.labels();
                    if (module.is.range()) {
                        module.update.position(module.secondThumbVal, $secondThumb);
                    }
                    module.update.position(module.thumbVal, $thumb);
                },
                takeStep: function (multiplier) {
                    if (!multiplier) {
                        multiplier = 1;
                    }
                    const step = module.get.step();
                    const currValue = module.get.currentThumbValue();
                    module.verbose('Taking a step');
                    if (step > 0) {
                        module.set.value(currValue + step * multiplier);
                    } else if (step === 0) {
                        const precision = module.get.precision();
                        const newValue = currValue + (multiplier / precision);
                        module.set.value(Math.round(newValue * precision) / precision);
                    }
                },

                backStep: function (multiplier) {
                    if (!multiplier) {
                        multiplier = 1;
                    }
                    const step = module.get.step();
                    const currValue = module.get.currentThumbValue();
                    module.verbose('Going back a step');
                    if (step > 0) {
                        module.set.value(currValue - step * multiplier);
                    } else if (step === 0) {
                        const precision = module.get.precision();
                        const newValue = currValue - (multiplier / precision);
                        module.set.value(Math.round(newValue * precision) / precision);
                    }
                },

                is: {
                    prime: function (n) {
                        if (module.cache['prime' + n] === undefined) {
                            let p = true;
                            for (let i = 2, s = Math.sqrt(n); i <= s; i++) {
                                if (n % i === 0) {
                                    p = false;

                                    break;
                                }
                            }
                            if (p) {
                                p = n > 1;
                            }

                            module.cache['prime' + n] = p;
                        }

                        return module.cache['prime' + n];
                    },
                    range: function () {
                        let isRange = $module.hasClass(className.range);
                        if (!isRange && (settings.minRange || settings.maxRange)) {
                            $module.addClass(className.range);
                            isRange = true;
                        }

                        return isRange;
                    },
                    hover: function () {
                        return isHover;
                    },
                    focused: function () {
                        return $module.is(':focus');
                    },
                    disabled: function () {
                        return $module.hasClass(className.disabled);
                    },
                    labeled: function () {
                        let isLabeled = $module.hasClass(className.labeled);
                        if (!isLabeled && (settings.restrictedLabels.length > 0 || settings.showLabelTicks !== false)) {
                            $module.addClass(className.labeled);
                            isLabeled = true;
                        }

                        return isLabeled;
                    },
                    reversed: function () {
                        return $module.hasClass(className.reversed);
                    },
                    vertical: function () {
                        return $module.hasClass(className.vertical);
                    },
                    smooth: function () {
                        return settings.smooth || $module.hasClass(className.smooth);
                    },
                },

                get: {
                    currentRangeDiff: function (value) {
                        let currentRangeDiff;
                        if ($currThumb.hasClass('second')) {
                            currentRangeDiff = module.thumbVal < value
                                ? value - module.thumbVal
                                : module.thumbVal - value;
                        } else {
                            currentRangeDiff = module.secondThumbVal > value
                                ? module.secondThumbVal - value
                                : value - module.secondThumbVal;
                        }

                        return currentRangeDiff;
                    },
                    edgeValue: function (value, edgeValue) {
                        if ($currThumb.hasClass('second')) {
                            value = module.thumbVal < value
                                ? module.thumbVal + edgeValue
                                : module.thumbVal - edgeValue;
                        } else {
                            value = module.secondThumbVal < value
                                ? module.secondThumbVal + edgeValue
                                : module.secondThumbVal - edgeValue;
                        }

                        return value;
                    },
                    trackOffset: function () {
                        if (module.is.vertical()) {
                            return $track.offset().top;
                        }

                        return $track.offset().left;
                    },
                    trackLength: function () {
                        if (module.is.vertical()) {
                            return $track.height();
                        }

                        return $track.width();
                    },
                    trackLeft: function () {
                        if (module.is.vertical()) {
                            return $track.position().top;
                        }

                        return $track.position().left;
                    },
                    trackStartPos: function () {
                        return module.is.reversed() ? module.get.trackLeft() + module.get.trackLength() : module.get.trackLeft();
                    },
                    trackEndPos: function () {
                        return module.is.reversed() ? module.get.trackLeft() : module.get.trackLeft() + module.get.trackLength();
                    },
                    trackStartMargin: function () {
                        let margin;
                        if (module.is.vertical()) {
                            margin = module.is.reversed() ? $module.css('padding-bottom') : $module.css('padding-top');
                        } else {
                            margin = module.is.reversed() ? $module.css('padding-right') : $module.css('padding-left');
                        }

                        return margin || '0px';
                    },
                    trackEndMargin: function () {
                        let margin;
                        if (module.is.vertical()) {
                            margin = module.is.reversed() ? $module.css('padding-top') : $module.css('padding-bottom');
                        } else {
                            margin = module.is.reversed() ? $module.css('padding-left') : $module.css('padding-right');
                        }

                        return margin || '0px';
                    },
                    precision: function () {
                        if (module.cache.precision === undefined) {
                            let decimalPlaces;
                            const step = module.get.step();
                            if (step !== 0) {
                                // Values sit on min, min + step, min + 2 * step, ...
                                // so they need the decimal places of both step and min
                                const countDecimals = function (number) {
                                    const [mantissa, exponent] = String(number).split('e');
                                    const split = mantissa.split('.');
                                    const decimals = split.length === 2 ? split[1].length : 0;

                                    return Math.max(0, decimals - (exponent === undefined ? 0 : Number.parseInt(exponent, 10)));
                                };
                                const stepDecimals = countDecimals(step);
                                // Use the larger of step and min decimal places, capped at 308
                                // to prevent 10 ** decimalPlaces from overflowing to Infinity.
                                decimalPlaces = Math.min(Math.max(stepDecimals, countDecimals(module.get.min())), 308);
                                module.cache.stepDecimals = Math.min(stepDecimals, 308);
                            } else {
                                decimalPlaces = settings.decimalPlaces;
                                module.cache.stepDecimals = decimalPlaces;
                            }
                            const precision = 10 ** decimalPlaces;
                            module.debug('Precision determined', precision);
                            module.cache.precision = precision;
                            module.cache.decimalPlaces = decimalPlaces;
                        }

                        return module.cache.precision;
                    },
                    roundedValue: function (value, decimalPlaces) {
                        // Round through the decimal string: multiplying by a huge precision
                        // moves grid values such as 5 off the grid (5 * 1e24 / 1e24).
                        // toFixed stops at 100 digits; beyond that the value is kept as is.
                        // read.metadata() can hand over a numeric string such as "5.0"
                        const number = Number(value);
                        if (module.get.step() === 0) {
                            // Unstepped sliders round like determine.value, so the tooltip doesn't change on release
                            const precision = module.get.precision();

                            return Math.round(number * precision) / precision;
                        }

                        return decimalPlaces <= 100 ? Number(number.toFixed(decimalPlaces)) : number;
                    },
                    gridValue: function (offset, stepCount) {
                        // offset is a multiple of step. Round it to the step's decimal places, then
                        // add min as exact decimals: adding floats first gives 4.999999999999999
                        // for 5 + 9e-24, and rounding afterwards can't fix noise below 1e-16.
                        const precision = module.get.precision();
                        if (module.get.step() === 0) {
                            // Unstepped sliders keep rounding the final value to decimalPlaces, not just the offset
                            return Math.round((offset + module.get.min()) * precision) / precision;
                        }
                        if (!Number.isFinite(offset)) {
                            // Infinity and NaN have no decimal digits to parse
                            return offset + module.get.min();
                        }
                        const { stepDecimals } = module.cache;
                        const parseDecimal = function (text) {
                            const [mantissa, exponent = '0'] = text.split('e');
                            const [whole, fraction = ''] = mantissa.split('.');
                            const scale = fraction.length - Number.parseInt(exponent, 10);
                            const digits = BigInt(whole + fraction);

                            return scale < 0 ? [digits * 10n ** BigInt(-scale), 0] : [digits, scale];
                        };
                        // When a step count is provided, multiply step in decimal to avoid float noise
                        // (e.g., 3 * 1.5e-101 => 4.5000000000000005e-101 as a float, 4.5e-101 exactly).
                        let offsetDigits;
                        let offsetScale;
                        if (stepCount !== undefined && Number.isInteger(stepCount)) {
                            const [stepBigInt, stepScale] = parseDecimal(String(module.get.step()));
                            [offsetDigits, offsetScale] = [BigInt(stepCount) * stepBigInt, stepScale];
                        } else {
                            [offsetDigits, offsetScale] = parseDecimal(stepDecimals <= 100 ? offset.toFixed(stepDecimals) : String(offset));
                        }
                        const [minDigits, minScale] = parseDecimal(String(module.get.min()));
                        const scale = Math.max(offsetScale, minScale);
                        const sum = (offsetDigits * 10n ** BigInt(scale - offsetScale)) + (minDigits * 10n ** BigInt(scale - minScale));

                        return Number(sum + 'e-' + scale);
                    },
                    min: function () {
                        return settings.min;
                    },
                    max: function () {
                        if (module.cache.max === undefined) {
                            const step = module.get.step();
                            const min = module.get.min();
                            // Max is on the grid when min + nearest * step lands on it, either as floats
                            // (step 1/3 over 0..1) or as exact decimals (1.1 + 0.1 is 1.2000000000000002
                            // as floats, and 1000.3 - 1000.1 is 0.19999999999993179). A tolerance on the
                            // residual would also accept distinct off-grid values such as 1e15 + 0.125.
                            const range = settings.max - min;
                            const quotient = step === 0 ? 0 : range / step;
                            const nearest = Math.round(quotient);
                            const nearestOffset = nearest * step;
                            const divisible = step === 0
                                || min + nearestOffset === settings.max
                                || (Number.isFinite(nearestOffset) && module.get.gridValue(nearestOffset, nearest) === settings.max);
                            if (!divisible) {
                                module.debug('Max value not divisible by given step. Increasing max value.', settings.max, step);
                            }
                            // A range shorter than one step still keeps one step, so the range never collapses to zero width
                            const steps = quotient > 0 && quotient < 1 ? 1 : Math.floor(quotient);
                            // A step count that overflows (step 1e-308 over a range of 20) can't be
                            // parsed as decimals, and every value is on such a fine grid anyway.
                            // When divisible, use gridValue(nearest) rather than settings.max so that
                            // goto.max and endpoint dragging both use the same grid representation
                            // (e.g. step 1/3 gives gridValue 0.9999... for 3 steps, not 1).
                            module.cache.max = !Number.isFinite(steps) || step === 0
                                ? settings.max
                                : (divisible ? module.get.gridValue(nearestOffset, nearest) : module.get.gridValue(steps * step, steps));
                        }

                        return module.cache.max;
                    },
                    step: function () {
                        return settings.step;
                    },
                    numLabels: function () {
                        if (module.cache.numLabels === undefined) {
                            const step = module.get.step();
                            const range = module.get.max() - module.get.min();
                            // Count steps as a plain integer; using display precision here amplifies
                            // floating-point noise and can produce non-integer label counts.
                            // Without a step, labels stay one per unit as before.
                            const precision = module.get.precision();
                            const value = step === 0 ? Math.round(range * precision) / precision : Math.round(range / step);
                            module.debug('Determined that there should be ' + value + ' labels');
                            module.cache.numLabels = value;
                        }

                        return module.cache.numLabels;
                    },
                    labelType: function () {
                        return settings.labelType;
                    },
                    label: function (value, stepValue) {
                        if (isFunction(interpretLabel)) {
                            return interpretLabel(value, stepValue, module);
                        }

                        switch (settings.labelType) {
                            case settings.labelTypes.number: {
                                return stepValue;
                            }
                            case settings.labelTypes.letter: {
                                if (value < 0 || module.get.precision() > 1) {
                                    module.error(error.invalidLetterNumber, value);

                                    return value;
                                }
                                let letterLabel = '';
                                const letters = Array.isArray(settings.letters) ? settings.letters : [...String(settings.letters)];
                                const lettersLen = letters.length;

                                while (stepValue >= 0) {
                                    letterLabel = letters[stepValue % lettersLen] + letterLabel;
                                    stepValue = Math.floor(stepValue / lettersLen) - 1;
                                }

                                return letterLabel;
                            }
                            default: {
                                return value;
                            }
                        }
                    },
                    value: function () {
                        return value;
                    },
                    settings: function () {
                        return settings;
                    },
                    currentThumbValue: function () {
                        return $currThumb !== undefined && $currThumb.hasClass('second') ? module.secondThumbVal : module.thumbVal;
                    },
                    thumbValue: function (which) {
                        switch (which) {
                            case 'second': {
                                if (module.is.range()) {
                                    return module.secondThumbVal;
                                }

                                module.error(error.notrange);

                                break;
                            }
                            default: {
                                return module.thumbVal;
                            }
                        }
                    },
                    multiplier: function () {
                        return settings.pageMultiplier;
                    },
                    thumbPosition: function (which) {
                        switch (which) {
                            case 'second': {
                                if (module.is.range()) {
                                    return secondPos;
                                }

                                module.error(error.notrange);

                                break;
                            }
                            default: {
                                return position;
                            }
                        }
                    },
                    gapRatio: function () {
                        let gapRatio = 1;

                        if (settings.autoAdjustLabels) {
                            const numLabels = module.get.numLabels();
                            const primePlus = module.is.prime(numLabels) ? 1 : 0;
                            const trackLength = module.get.trackLength();
                            let gapCounter = 1;

                            // While the distance between two labels is too short,
                            // we divide the number of labels at each iteration
                            // and apply only if the modulo of the operation is an odd number.
                            if (trackLength > 0) {
                                while ((trackLength / numLabels) * gapCounter < settings.labelDistance) {
                                    if (!((numLabels + primePlus) % gapCounter) || settings.autoAdjustLabels === 'fixed') {
                                        gapRatio = gapCounter;
                                    }
                                    gapCounter += 1;
                                }
                            }
                        }

                        return gapRatio;
                    },
                },

                determine: {
                    pos: function (pagePos) {
                        return module.is.reversed()
                            ? module.get.trackStartPos() - pagePos + module.get.trackOffset()
                            : pagePos - module.get.trackOffset() - module.get.trackStartPos();
                    },
                    closestThumb: function (eventPos) {
                        const thumbPos = Number.parseFloat(module.determine.thumbPos($thumb));
                        const thumbDelta = Math.abs(eventPos - thumbPos);
                        const secondThumbPos = Number.parseFloat(module.determine.thumbPos($secondThumb));
                        const secondThumbDelta = Math.abs(eventPos - secondThumbPos);
                        if (thumbDelta === secondThumbDelta && module.get.thumbValue() === module.get.min()) {
                            return $secondThumb;
                        }

                        return thumbDelta <= secondThumbDelta ? $thumb : $secondThumb;
                    },
                    closestThumbPos: function (eventPos) {
                        const thumbPos = Number.parseFloat(module.determine.thumbPos($thumb));
                        const thumbDelta = Math.abs(eventPos - thumbPos);
                        const secondThumbPos = Number.parseFloat(module.determine.thumbPos($secondThumb));
                        const secondThumbDelta = Math.abs(eventPos - secondThumbPos);

                        return thumbDelta <= secondThumbDelta ? thumbPos : secondThumbPos;
                    },
                    thumbPos: function ($element) {
                        return module.is.vertical()
                            ? (module.is.reversed() ? $element.css('bottom') : $element.css('top'))
                            : (module.is.reversed() ? $element.css('right') : $element.css('left'));
                    },
                    positionFromValue: function (val) {
                        const min = module.get.min();
                        const max = module.get.max();
                        const value = val > max
                            ? max
                            : Math.max(val, min);
                        const trackLength = module.get.trackLength();
                        const ratio = (value - min) / (max - min);
                        const position = Math.round(ratio * trackLength);
                        module.verbose('Determined position: ' + position + ' from value: ' + value);

                        return position;
                    },
                    positionFromRatio: function (ratio) {
                        const trackLength = module.get.trackLength();
                        const step = module.get.step();
                        const position = Math.round(ratio * trackLength);
                        const adjustedPos = step === 0 ? position : Math.round(position / step) * step;
                        module.verbose('Determined position: ' + position + ' from ratio: ' + ratio);

                        return adjustedPos;
                    },
                    valueFromEvent: function (event) {
                        const eventPos = module.determine.eventPos(event);
                        const newPos = module.determine.pos(eventPos);
                        let value;
                        if (eventPos < module.get.trackOffset()) {
                            value = module.is.reversed() ? module.get.max() : module.get.min();
                        } else if (eventPos > module.get.trackOffset() + module.get.trackLength()) {
                            value = module.is.reversed() ? module.get.min() : module.get.max();
                        } else {
                            value = module.determine.value(newPos);
                        }

                        return value;
                    },
                    smoothValueFromEvent: function (event) {
                        const min = module.get.min();
                        const max = module.get.max();
                        const trackLength = module.get.trackLength();
                        const eventPos = module.determine.eventPos(event);
                        let newPos = eventPos - module.get.trackOffset();
                        let ratio;
                        newPos = newPos < 0
                            ? 0
                            : Math.min(newPos, trackLength);
                        ratio = newPos / trackLength;
                        if (module.is.reversed()) {
                            ratio = 1 - ratio;
                        }

                        return ratio * (max - min) + min;
                    },
                    eventPos: function (event) {
                        if (event.type === 'touchmove' || event.type === 'touchend') {
                            const touchEvent = event.touches ? event : event.originalEvent;
                            let touch = touchEvent.changedTouches[0]; // fall back to first touch if correct touch not found
                            for (const t of touchEvent.touches) {
                                if (t.identifier === touchIdentifier) {
                                    touch = t;

                                    break;
                                }
                            }
                            const touchY = touch.pageY;
                            const touchX = touch.pageX;

                            return module.is.vertical() ? touchY : touchX;
                        }
                        const clickY = event.pageY || event.originalEvent.pageY;
                        const clickX = event.pageX || event.originalEvent.pageX;

                        return module.is.vertical() ? clickY : clickX;
                    },
                    value: function (position) {
                        const startPos = module.is.reversed() ? module.get.trackEndPos() : module.get.trackStartPos();
                        const endPos = module.is.reversed() ? module.get.trackStartPos() : module.get.trackEndPos();
                        const ratio = (position - startPos) / (endPos - startPos);
                        const range = module.get.max() - module.get.min();
                        const step = module.get.step();
                        const value = ratio * range;
                        const stepCount = step === 0 ? undefined : Math.round(value / step);
                        // A step so fine that the step count overflows leaves the value as is
                        const difference = step === 0 || !Number.isFinite(stepCount) ? value : stepCount * step;
                        module.verbose('Determined value based upon position: ' + position + ' as: ' + value);
                        if (value !== difference) {
                            module.verbose('Rounding value to closest step: ' + difference);
                        }
                        // Use precision to avoid ugly JavaScript floating point rounding issues
                        // (like 35 * .01 = 0.35000000000000003)
                        module.verbose('Cutting off additional decimal places');

                        return module.get.gridValue(difference, stepCount);
                    },
                    keyMovement: function (event) {
                        const key = event.which;
                        const downArrow = module.is.vertical()
                            ? (module.is.reversed() ? keys.downArrow : keys.upArrow)
                            : keys.downArrow;
                        const upArrow = module.is.vertical()
                            ? (module.is.reversed() ? keys.upArrow : keys.downArrow)
                            : keys.upArrow;
                        const leftArrow = !module.is.vertical()
                            ? (module.is.reversed() ? keys.rightArrow : keys.leftArrow)
                            : keys.leftArrow;
                        const rightArrow = !module.is.vertical()
                            ? (module.is.reversed() ? keys.leftArrow : keys.rightArrow)
                            : keys.rightArrow;
                        if (key === downArrow || key === leftArrow) {
                            return SINGLE_BACKSTEP;
                        }
                        if (key === upArrow || key === rightArrow) {
                            return SINGLE_STEP;
                        }
                        if (key === keys.pageDown) {
                            return BIG_BACKSTEP;
                        }
                        if (key === keys.pageUp) {
                            return BIG_STEP;
                        }

                        return NO_STEP;
                    },
                },

                handleNewValuePosition: function (val) {
                    const min = module.get.min();
                    const max = module.get.max();
                    if (val <= min) {
                        val = min;
                    } else if (val >= max) {
                        val = max;
                    }

                    return module.determine.positionFromValue(val);
                },

                set: {
                    active: function (thumbVal, secondThumbVal) {
                        if (settings.highlightRange) {
                            if (secondThumbVal < thumbVal) {
                                const tempVal = secondThumbVal;
                                secondThumbVal = thumbVal;
                                thumbVal = tempVal;
                            }
                            const $children = $labels.find('.label');
                            $children.each(function (index) {
                                const $child = $(this);
                                let attrValue = $child.attr('data-value');
                                if (attrValue) {
                                    attrValue = Number.parseInt(attrValue, 10);
                                    if (attrValue >= thumbVal && attrValue <= secondThumbVal) {
                                        $child.addClass(className.active);
                                    } else {
                                        $child.removeClass(className.active);
                                    }
                                }
                            });
                        }
                    },
                    value: function (newValue, fireChange) {
                        fireChange = fireChange !== false;
                        const toReset = previousValue === undefined;
                        previousValue = previousValue === undefined ? module.get.value() : previousValue;
                        module.update.value(newValue, function (value, thumbVal, secondThumbVal) {
                            if ((!initialLoad || settings.fireOnInit) && fireChange) {
                                if (newValue !== previousValue) {
                                    settings.onChange.call(element, value, thumbVal, secondThumbVal);
                                }
                                settings.onMove.call(element, value, thumbVal, secondThumbVal);
                            }
                            if (toReset) {
                                previousValue = undefined;
                            }
                        });
                    },
                    rangeValue: function (first, second, fireChange) {
                        fireChange = fireChange !== false;
                        if (module.is.range()) {
                            const min = module.get.min();
                            const max = module.get.max();
                            const toReset = previousValue === undefined;
                            previousValue = previousValue === undefined ? module.get.value() : previousValue;
                            if (first <= min) {
                                first = min;
                            } else if (first >= max) {
                                first = max;
                            }
                            if (second <= min) {
                                second = min;
                            } else if (second >= max) {
                                second = max;
                            }
                            module.thumbVal = first;
                            module.secondThumbVal = second;
                            value = Math.abs(module.thumbVal - module.secondThumbVal);
                            module.update.position(module.thumbVal, $thumb);
                            module.update.position(module.secondThumbVal, $secondThumb);
                            if ((!initialLoad || settings.fireOnInit) && fireChange) {
                                if (value !== previousValue) {
                                    settings.onChange.call(element, value, module.thumbVal, module.secondThumbVal);
                                }
                                settings.onMove.call(element, value, module.thumbVal, module.secondThumbVal);
                            }
                            if (toReset) {
                                previousValue = undefined;
                            }
                        } else {
                            module.error(error.notrange);
                        }
                    },
                    position: function (position, which) {
                        const thumbVal = module.determine.value(position);
                        if (which === 'second') {
                            module.secondThumbVal = thumbVal;
                            module.update.position(thumbVal, $secondThumb);
                        } else {
                            module.thumbVal = thumbVal;
                            module.update.position(thumbVal, $thumb);
                        }
                        value = Math.abs(module.thumbVal - (module.secondThumbVal || 0));
                        module.set.value(value);
                    },
                },

                update: {
                    value: function (newValue, callback) {
                        const min = module.get.min();
                        const max = module.get.max();
                        if (newValue <= min) {
                            newValue = min;
                        } else if (newValue >= max) {
                            newValue = max;
                        }
                        if (!module.is.range()) {
                            value = newValue;
                            module.thumbVal = value;
                        } else {
                            if ($currThumb === undefined) {
                                $currThumb = newValue <= module.get.currentThumbValue() ? $thumb : $secondThumb;
                            }
                            if (!$currThumb.hasClass('second')) {
                                if (settings.preventCrossover && module.is.range()) {
                                    newValue = Math.min(module.secondThumbVal - (settings.minRange || 0), newValue);
                                }
                                module.thumbVal = newValue;
                            } else {
                                if (settings.preventCrossover && module.is.range()) {
                                    newValue = Math.max(module.thumbVal + (settings.minRange || 0), newValue);
                                }
                                module.secondThumbVal = newValue;
                            }
                            value = Math.abs(module.thumbVal - module.secondThumbVal);
                        }
                        module.update.position(newValue);
                        module.debug('Setting slider value to ' + value);
                        if (typeof callback === 'function') {
                            callback(value, module.thumbVal, module.secondThumbVal);
                        }
                    },
                    position: function (newValue, $element) {
                        const newPos = module.handleNewValuePosition(newValue);
                        const $targetThumb = $element || $currThumb;
                        let thumbVal = module.thumbVal || module.get.min();
                        let secondThumbVal = module.secondThumbVal || module.get.min();
                        if (settings.showThumbTooltip) {
                            module.get.precision();
                            $targetThumb.attr('data-tooltip', module.get.roundedValue(newValue, module.cache.decimalPlaces));
                        }
                        if (module.is.range()) {
                            if (!$targetThumb.hasClass('second')) {
                                position = newPos;
                                thumbVal = newValue;
                            } else {
                                secondPos = newPos;
                                secondThumbVal = newValue;
                            }
                        } else {
                            position = newPos;
                            thumbVal = newValue;
                        }
                        module.set.active(thumbVal, secondThumbVal);
                        let trackPosValue;
                        let thumbPosValue;
                        const min = module.get.min();
                        const max = module.get.max();
                        const thumbPosPercent = 100 * ((newValue - min) / (max - min));
                        const trackStartPosPercent = 100 * ((Math.min(thumbVal, secondThumbVal) - min) / (max - min));
                        const trackEndPosPercent = 100 * (1 - (Math.max(thumbVal, secondThumbVal) - min) / (max - min));
                        if (module.is.vertical()) {
                            if (module.is.reversed()) {
                                thumbPosValue = { bottom: 'calc(' + thumbPosPercent + '% - ' + offset + 'px)', top: 'auto' };
                                trackPosValue = { bottom: trackStartPosPercent + '%', top: trackEndPosPercent + '%' };
                            } else {
                                thumbPosValue = { top: 'calc(' + thumbPosPercent + '% - ' + offset + 'px)', bottom: 'auto' };
                                trackPosValue = { top: trackStartPosPercent + '%', bottom: trackEndPosPercent + '%' };
                            }
                        } else if (module.is.reversed()) {
                            thumbPosValue = { right: 'calc(' + thumbPosPercent + '% - ' + offset + 'px)', left: 'auto' };
                            trackPosValue = { right: trackStartPosPercent + '%', left: trackEndPosPercent + '%' };
                        } else {
                            thumbPosValue = { left: 'calc(' + thumbPosPercent + '% - ' + offset + 'px)', right: 'auto' };
                            trackPosValue = { left: trackStartPosPercent + '%', right: trackEndPosPercent + '%' };
                        }
                        $targetThumb.css(thumbPosValue);
                        $trackFill.css(trackPosValue);
                        module.debug('Setting slider position to ' + newPos);
                    },
                    labelPosition: function (ratio, $label) {
                        const startMargin = module.get.trackStartMargin();
                        const endMargin = module.get.trackEndMargin();
                        const posDir = module.is.vertical()
                            ? (module.is.reversed() ? 'bottom' : 'top')
                            : (module.is.reversed() ? 'right' : 'left');
                        const startMarginMod = module.is.reversed() && !module.is.vertical()
                            ? ' - '
                            : ' + ';
                        const position = '(100% - ' + startMargin + ' - ' + endMargin + ') * ' + ratio;
                        $label.css(posDir, 'calc(' + position + startMarginMod + startMargin + ')');
                    },
                },

                goto: {
                    max: function () {
                        module.set.value(module.get.max());
                    },
                    min: function () {
                        module.set.value(module.get.min());
                    },
                },

                read: {
                    metadata: function () {
                        const data = {
                            thumbVal: $module.data(metadata.thumbVal),
                            secondThumbVal: $module.data(metadata.secondThumbVal),
                        };
                        if (data.thumbVal) {
                            if (module.is.range() && data.secondThumbVal) {
                                module.debug('Current value set from metadata', data.thumbVal, data.secondThumbVal);
                                module.set.rangeValue(data.thumbVal, data.secondThumbVal);
                            } else {
                                module.debug('Current value set from metadata', data.thumbVal);
                                module.set.value(data.thumbVal);
                            }
                        }
                    },
                    settings: function () {
                        if (settings.start !== false) {
                            if (module.is.range()) {
                                const rangeDiff = settings.end - settings.start;
                                if (rangeDiff < 0
                                    || (settings.minRange && rangeDiff < settings.minRange)
                                    || (settings.maxRange && rangeDiff > settings.maxRange)
                                    || (settings.minRange && settings.maxRange && settings.minRange > settings.maxRange)
                                ) {
                                    module.error(error.invalidRanges, settings.start, settings.end, settings.minRange, settings.maxRange);
                                }
                                module.debug('Start position set from settings', settings.start, settings.end);
                                module.set.rangeValue(settings.start, settings.end);
                            } else {
                                module.debug('Start position set from settings', settings.start);
                                module.set.value(settings.start);
                            }
                        }
                    },
                },

                setting: function (name, value) {
                    module.debug('Changing setting', name, value);
                    if ($.isPlainObject(name)) {
                        $.extend(true, settings, name);
                    } else if (value !== undefined) {
                        if ($.isPlainObject(settings[name])) {
                            $.extend(true, settings[name], value);
                        } else {
                            settings[name] = value;
                        }
                    } else {
                        return settings[name];
                    }
                    module.clear.cache();
                },
                internal: function (name, value) {
                    if ($.isPlainObject(name)) {
                        $.extend(true, module, name);
                    } else if (value !== undefined) {
                        module[name] = value;
                    } else {
                        return module[name];
                    }
                },
                debug: function (...args) {
                    if (!settings.silent && settings.debug) {
                        if (settings.performance) {
                            module.performance.log(args);
                        } else {
                            module.debug = Function.prototype.bind.call(console.info, console, settings.name + ':');
                            module.debug.apply(console, args);
                        }
                    }
                },
                verbose: function (...args) {
                    if (!settings.silent && settings.verbose && settings.debug) {
                        if (settings.performance) {
                            module.performance.log(args);
                        } else {
                            module.verbose = Function.prototype.bind.call(console.info, console, settings.name + ':');
                            module.verbose.apply(console, args);
                        }
                    }
                },
                error: function (...args) {
                    if (!settings.silent) {
                        module.error = Function.prototype.bind.call(console.error, console, settings.name + ':');
                        module.error.apply(console, args);
                    }
                },

                performance: {
                    log: function (message) {
                        let currentTime;
                        let executionTime;
                        let previousTime;
                        if (settings.performance) {
                            currentTime = Date.now();
                            previousTime = time || currentTime;
                            executionTime = currentTime - previousTime;
                            time = currentTime;
                            performance.push({
                                Name: message[0],
                                Arguments: message.slice(1),
                                Element: element,
                                'Execution Time': executionTime,
                            });
                        }
                        clearTimeout(module.performance.timer);
                        module.performance.timer = setTimeout(function () {
                            module.performance.display();
                        }, 500);
                    },
                    display: function () {
                        let title = settings.name + ':';
                        let totalTime = 0;
                        time = false;
                        clearTimeout(module.performance.timer);
                        $.each(performance, function (index, data) {
                            totalTime += data['Execution Time'];
                        });
                        title += ' ' + totalTime + 'ms';
                        if (performance.length > 0) {
                            console.groupCollapsed(title);
                            console.table(performance);
                            console.groupEnd();
                        }
                        performance = [];
                    },
                },

                invoke: function (query, passedArguments = queryArguments, context = element) {
                    let object = instance;
                    let maxDepth;
                    let found;
                    let response;
                    if (typeof query === 'string' && object !== undefined) {
                        query = query.split(/[ .]/);
                        maxDepth = query.length - 1;
                        $.each(query, function (depth, value) {
                            const camelCaseValue = depth !== maxDepth
                                ? value + query[depth + 1].charAt(0).toUpperCase() + query[depth + 1].slice(1)
                                : query;
                            if ($.isPlainObject(object[camelCaseValue]) && (depth !== maxDepth)) {
                                object = object[camelCaseValue];
                            } else if (object[camelCaseValue] !== undefined) {
                                found = object[camelCaseValue];

                                return false;
                            } else if ($.isPlainObject(object[value]) && (depth !== maxDepth)) {
                                object = object[value];
                            } else if (object[value] !== undefined) {
                                found = object[value];

                                return false;
                            } else {
                                module.error(error.method, query);

                                return false;
                            }
                        });
                    }
                    if (isFunction(found)) {
                        response = found.apply(context, passedArguments);
                    } else if (found !== undefined) {
                        response = found;
                    }
                    if (Array.isArray(returnedValue)) {
                        returnedValue.push(response);
                    } else if (returnedValue !== undefined) {
                        returnedValue = [returnedValue, response];
                    } else if (response !== undefined) {
                        returnedValue = response;
                    }

                    return found;
                },
            };

            if (methodInvoked) {
                if (instance === undefined) {
                    module.initialize();
                }
                module.invoke(parameters);
            } else {
                if (instance !== undefined) {
                    instance.invoke('destroy');
                }
                module.initialize();
            }
        });

        return returnedValue !== undefined
            ? returnedValue
            : this;
    };

    $.fn.slider.settings = {

        silent: false,
        debug: false,
        verbose: false,
        performance: true,

        name: 'Slider',
        namespace: 'slider',

        error: {
            method: 'The method you called is not defined.',
            notrange: 'This slider is not a range slider',
            invalidRanges: 'Invalid range settings (start/end/minRange/maxRange)',
            invalidLetterNumber: 'Negative values or decimal places for labelType: "letter" are not supported',
        },

        metadata: {
            thumbVal: 'thumbVal',
            secondThumbVal: 'secondThumbVal',
        },

        min: 0,
        max: 20,
        step: 1,
        start: 0,
        end: 20,
        minRange: false,
        maxRange: false,
        labelType: 'number',
        showLabelTicks: false,
        smooth: false,
        autoAdjustLabels: true,
        labelDistance: 100,
        preventCrossover: true,
        fireOnInit: false,
        interpretLabel: false,
        letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',

        // the decimal place to round to if step is undefined
        decimalPlaces: 2,

        // page up/down multiplier. How many more times the steps to take on page up/down press
        pageMultiplier: 2,

        selector: {},

        className: {
            reversed: 'reversed',
            disabled: 'disabled',
            labeled: 'labeled',
            ticked: 'ticked',
            vertical: 'vertical',
            range: 'range',
            smooth: 'smooth',
            label: 'label',
            active: 'active',
        },

        keys: {
            pageUp: 33,
            pageDown: 34,
            leftArrow: 37,
            upArrow: 38,
            rightArrow: 39,
            downArrow: 40,
        },

        restrictedLabels: [],
        highlightRange: false,
        showThumbTooltip: false,
        tooltipConfig: {
            position: 'top center',
            variation: 'tiny black',
        },

        labelTypes: {
            number: 'number',
            letter: 'letter',
        },

        onChange: function (value, thumbVal, secondThumbVal) {},
        onMove: function (value, thumbVal, secondThumbVal) {},
    };
})(jQuery, window, document);
