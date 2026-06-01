(function() {
    'use strict';

    // ========================================================
    // INITIALIZATION & CONFIGURATION PROFILE
    // ========================================================
    const defaultConfig = {
        pulseRate: 7,          
        idleCheckRate: 20,     
        networkBuffer: 1500,   
        renderRate: 150,       
        outputLogs: true       
    };

    let activeProfile = { ...defaultConfig };

    const runtime = {
        hooks: new WeakSet(),
        isSuspended: false,
        modules: null,
        processedCampaigns: new Set(),
        assetUrl: 'https://raw.githubusercontent.com/Somebody0001discord/Phantomprojecter/main/Phantom%20Quest%20Core/logo.png',
        frameTimer: null,
        interpolatedProgress: 0,
        baselineProgress: 0,
        baselineTimestamp: 0,
        legacyTracking: {
            toString: Function.prototype.toString,
            Error: window.Error,
            RunningGameStore: {},
            ApplicationStreamingStore: {}
        }
    };

    const sysLog = (detail, category = 'info') => {
        if (!activeProfile.outputLogs) return;
        const timeMarker = new Date().toLocaleTimeString();
        const header = `[Quest Assistant ${timeMarker}]`;
        if (category === 'error') {
            console.error(`${header} Error: ${detail}`);
        } else if (category === 'success') {
            console.log(`${header} Success: ${detail}`);
        } else {
            console.log(`${header} Status: ${detail}`);
        }
    };

    // Environment protections and native method masquerading
    const protectedToString = function toString() {
        if (runtime.hooks.has(this)) return `function ${this.name}() { [native code] }`;
        return runtime.legacyTracking.toString.call(this);
    };
    Object.defineProperty(Function.prototype, 'toString', { value: protectedToString, configurable: true, writable: false });
    runtime.hooks.add(protectedToString);

    const BaseError = window.Error;
    const CloakedError = function Error(message) {
        const instance = new BaseError(message);
        const stackString = instance.stack;
        Object.defineProperty(instance, 'stack', {
            get: () => stackString ? stackString.replace(/at\s+.*?(?::\d+:\d+)/g, '').trim() : stackString,
            configurable: true
        });
        return instance;
    };
    CloakedError.prototype = BaseError.prototype;
    Object.defineProperty(CloakedError.prototype, 'constructor', { value: CloakedError, configurable: true });
    runtime.hooks.add(CloakedError);
    window.Error = CloakedError;

    const deploySecureHook = function(container, path, substitute) {
        if (!runtime.legacyTracking[container.constructor?.name]?.[path]) {
            if (!runtime.legacyTracking[container.constructor?.name]) runtime.legacyTracking[container.constructor?.name] = {};
            runtime.legacyTracking[container.constructor?.name][path] = container[path];
        }
        Object.defineProperty(substitute, 'name', { value: path, configurable: true });
        runtime.hooks.add(substitute);
        container[path] = substitute;
    };

    const dropMocks = () => {
        try {
            if (runtime.modules) {
                if (runtime.legacyTracking.RunningGameStore.getRunningGames) runtime.modules.RunningGameStore.getRunningGames = runtime.legacyTracking.RunningGameStore.getRunningGames;
                if (runtime.legacyTracking.RunningGameStore.getGameForPID) runtime.modules.RunningGameStore.getGameForPID = runtime.legacyTracking.RunningGameStore.getGameForPID;
                if (runtime.legacyTracking.ApplicationStreamingStore.getStreamerActiveStreamMetadata) runtime.modules.ApplicationStreamingStore.getStreamerActiveStreamMetadata = runtime.legacyTracking.ApplicationStreamingStore.getStreamerActiveStreamMetadata;
            }
            if (runtime.frameTimer) clearInterval(runtime.frameTimer);
            sysLog("Environment integrity reset to client defaults.", 'info');
        } catch (e) {}
    };

    // ========================================================
    // HARDWARE-ACCELERATED WINDOW DRAGGING INTERACTION
    // ========================================================
    const bindWindowDrag = (containerFrame, handleFrame) => {
        let deltaX = 0, deltaY = 0, anchorX = 0, anchorY = 0;
        handleFrame.style.cursor = 'move';
        const dragStart = (e) => {
            if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT' || e.target.tagName === 'IMG' || e.target.style.cursor === 'pointer') return;
            e.preventDefault();
            anchorX = e.clientX; anchorY = e.clientY;
            document.addEventListener('mouseup', dragEnd);
            document.addEventListener('mousemove', dragMove);
        };
        const dragMove = (e) => {
            e.preventDefault();
            deltaX = anchorX - e.clientX; deltaY = anchorY - e.clientY;
            anchorX = e.clientX; anchorY = e.clientY;
            containerFrame.style.top = (containerFrame.offsetTop - deltaY) + "px";
            containerFrame.style.left = (containerFrame.offsetLeft - deltaX) + "px";
            containerFrame.style.right = 'auto'; 
        };
        const dragEnd = () => {
            document.removeEventListener('mouseup', dragEnd);
            document.removeEventListener('mousemove', dragMove);
        };
        handleFrame.addEventListener('mousedown', dragStart);
    };

    // ========================================================
    // CORE DASHBOARD RENDERING PIPELINE
    // ========================================================
    const ui = { hud: null, bar: null, quest: null, task: null, status: null, metrics: null, pct: null, pauseBtn: null, fab: null, syncBtn: null };

    const assembleUserInterface = () => {
        if (ui.hud && document.getElementById('phantom-premium-dashboard')) return ui.hud;

        const hud = document.createElement('div');
        hud.id = 'phantom-premium-dashboard';
        hud.style.cssText = `
            position: fixed; top: 80px; left: calc(100vw - 364px); width: 340px;
            background: #313338; border: 1px solid rgba(255, 255, 255, 0.05);
            border-radius: 8px; padding: 16px; color: #dbdee1;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 13px; z-index: 1000000; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
            pointer-events: auto; user-select: none; box-sizing: border-box;
        `;

        const titleHeader = document.createElement('div');
        titleHeader.style.cssText = 'display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px; margin-bottom: 14px;';
        
        const graphicBox = document.createElement('div');
        graphicBox.style.cssText = 'display: flex; align-items: center; gap: 10px;';
        const brandIcon = document.createElement('img');
        brandIcon.src = runtime.assetUrl;
        brandIcon.style.cssText = 'width: 24px; height: 24px; border-radius: 6px; object-fit: contain;';
        const titleString = document.createElement('span');
        titleString.style.cssText = 'font-weight: 700; font-size: 13px; color: #f2f3f5; letter-spacing: 0.2px;';
        titleString.innerText = 'Quest Assistant';
        graphicBox.appendChild(brandIcon); graphicBox.appendChild(titleString);
        
        const minimizeAction = document.createElement('span');
        minimizeAction.style.cssText = 'color: #949ba4; font-size: 11px; cursor: pointer; font-weight: 600; transition: color 0.1s; text-transform: uppercase;';
        minimizeAction.innerText = 'Hide Window';
        titleHeader.appendChild(graphicBox); titleHeader.appendChild(minimizeAction);
        hud.appendChild(titleHeader);

        const gridDisplay = document.createElement('div');
        gridDisplay.style.cssText = 'display: grid; grid-template-columns: 95px 1fr; gap: 10px; margin-bottom: 14px; line-height: 1.6; font-size: 13px;';
        const buildSectionRow = (title, elementId, hexColor) => {
            const sideTitle = document.createElement('div'); sideTitle.style.color = '#949ba4'; sideTitle.innerText = title;
            const dataField = document.createElement('div'); dataField.id = elementId; dataField.style.cssText = `color: ${hexColor}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`;
            gridDisplay.appendChild(sideTitle); gridDisplay.appendChild(dataField);
            return dataField;
        };
        ui.quest = buildSectionRow('Active Quest:', 'pq-name', '#f2f3f5');
        ui.task = buildSectionRow('Quest Mode:', 'pq-type', '#b5bac1');
        ui.status = buildSectionRow('Current Status:', 'pq-status', '#5865f2');
        hud.appendChild(gridDisplay);

        const meterTray = document.createElement('div');
        meterTray.style.cssText = 'background: #1e1f22; height: 8px; border-radius: 4px; overflow: hidden; margin-bottom: 6px; position: relative;';
        ui.bar = document.createElement('div');
        ui.bar.style.cssText = 'background: #5865f2; width: 100%; height: 100%; transition: transform 0.15s linear; transform-origin: left; transform: scaleX(0); border-radius: 4px;';
        meterTray.appendChild(ui.bar); hud.appendChild(meterTray);

        const detailSpread = document.createElement('div');
        detailSpread.style.cssText = 'display: flex; justify-content: space-between; font-size: 12px; color: #949ba4; font-weight: 500; margin-bottom: 16px;';
        ui.metrics = document.createElement('span'); ui.pct = document.createElement('span');
        detailSpread.appendChild(ui.metrics); detailSpread.appendChild(ui.pct);
        hud.appendChild(detailSpread);

        const dynamicControlsRow = document.createElement('div');
        dynamicControlsRow.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;';
        
        ui.pauseBtn = document.createElement('div');
        ui.pauseBtn.style.cssText = 'background: #23a55a; color: #fff; text-align: center; border-radius: 4px; padding: 8px 0; font-size: 12px; font-weight: 600; cursor: pointer; transition: background 0.1s;';
        ui.pauseBtn.innerText = 'Pause Assistant';
        
        ui.syncBtn = document.createElement('div');
        ui.syncBtn.style.cssText = 'background: #4e5058; color: #fff; text-align: center; border-radius: 4px; padding: 8px 0; font-size: 12px; font-weight: 600; cursor: pointer; transition: background 0.1s;';
        ui.syncBtn.innerText = 'Check Progress';
        
        dynamicControlsRow.appendChild(ui.pauseBtn); dynamicControlsRow.appendChild(ui.syncBtn);
        hud.appendChild(dynamicControlsRow);

        // Advanced Expandable Dropdown Structure
        const configPanel = document.createElement('div');
        configPanel.style.cssText = 'background: #2b2d31; border-radius: 6px; border: 1px solid rgba(255,255,255,0.02); margin-bottom: 12px; overflow: hidden;';
        
        const sectionToggleLabel = document.createElement('div');
        sectionToggleLabel.style.cssText = 'font-size: 11px; font-weight: 700; color: #949ba4; text-transform: uppercase; padding: 10px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: background 0.1s;';
        sectionToggleLabel.innerHTML = '<span>Advanced Settings</span><span id="phantom-arrow">[+]</span>';
        configPanel.appendChild(sectionToggleLabel);

        const accordionContent = document.createElement('div');
        accordionContent.style.cssText = 'display: none; padding: 0 10px 10px 10px; border-top: 1px solid rgba(255,255,255,0.04);';
        
        const attachInputField = (labelTitle, assignedValue, descriptiveText) => {
            const block = document.createElement('div');
            block.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-top: 10px;';
            const descriptiveLabel = document.createElement('span'); descriptiveLabel.style.cssText = 'color: #b5bac1; font-size: 12px;'; descriptiveLabel.innerText = labelTitle;
            const textElement = document.createElement('input');
            textElement.type = 'number'; textElement.value = assignedValue; textElement.placeholder = descriptiveText;
            textElement.style.cssText = 'width: 60px; background: #1e1f22; border: 1px solid rgba(255,255,255,0.08); border-radius: 4px; color: #f2f3f5; font-size: 12px; padding: 4px 6px; text-align: center; outline: none;';
            block.appendChild(descriptiveLabel); block.appendChild(textElement);
            return { block, textElement };
        };

        const cadenceNode = attachInputField('Update Rate (seconds):', activeProfile.pulseRate, '7');
        accordionContent.appendChild(cadenceNode.block);

        const jitterNode = attachInputField('Network Jitter (ms):', activeProfile.networkBuffer, '1500');
        accordionContent.appendChild(jitterNode.block);

        const screenNode = attachInputField('UI Refresh (ms):', activeProfile.renderRate, '150');
        accordionContent.appendChild(screenNode.block);

        const panelFooterRow = document.createElement('div');
        panelFooterRow.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;';
        const downloadProfileBtn = document.createElement('div');
        downloadProfileBtn.style.cssText = 'background: #248046; color: #fff; text-align: center; border-radius: 4px; padding: 6px 0; font-size: 11px; font-weight: 600; cursor: pointer;';
        downloadProfileBtn.innerText = 'Save Config';
        const defaultRollbackBtn = document.createElement('div');
        defaultRollbackBtn.style.cssText = 'background: #da373c; color: #fff; text-align: center; border-radius: 4px; padding: 6px 0; font-size: 11px; font-weight: 600; cursor: pointer;';
        defaultRollbackBtn.innerText = 'Reset Defaults';
        panelFooterRow.appendChild(downloadProfileBtn); panelFooterRow.appendChild(defaultRollbackBtn);
        accordionContent.appendChild(panelFooterRow);
        
        configPanel.appendChild(accordionContent);
        hud.appendChild(configPanel);

        // Accordion functionality tracking
        sectionToggleLabel.addEventListener('click', () => {
            const arrow = document.getElementById('phantom-arrow');
            if (accordionContent.style.display === 'none') {
                accordionContent.style.display = 'block';
                arrow.innerText = '[-]';
                sectionToggleLabel.style.background = 'rgba(255,255,255,0.02)';
            } else {
                accordionContent.style.display = 'none';
                arrow.innerText = '[+]';
                sectionToggleLabel.style.background = 'transparent';
            }
        });

        // Minimized floating handle tracking
        const fab = document.createElement('div');
        fab.id = 'phantom-premium-fab';
        fab.style.cssText = `
            position: fixed; top: 80px; left: calc(100vw - 74px); width: 50px; height: 50px;
            background: #23a55a; border-radius: 25px; display: none; align-items: center; justify-content: center;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); cursor: pointer; z-index: 1000000;
            transition: background 0.15s, transform 0.2s; border: 1px solid rgba(255, 255, 255, 0.05);
            overflow: hidden;
        `;
        const circleLogo = document.createElement('img');
        circleLogo.src = runtime.assetUrl;
        circleLogo.style.cssText = 'width: 100%; height: 100%; object-fit: cover; pointer-events: none; transition: transform 0.2s;';
        fab.appendChild(circleLogo);

        minimizeAction.addEventListener('click', () => {
            hud.style.display = 'none';
            fab.style.top = hud.style.top;
            fab.style.left = hud.style.left !== 'auto' ? (parseInt(hud.style.left) + 290) + 'px' : 'calc(100vw - 74px)';
            fab.style.display = 'flex';
        });

        fab.addEventListener('click', () => {
            if (fab.dataset.dragged === 'true') { fab.dataset.dragged = 'false'; return; }
            fab.style.display = 'none';
            hud.style.left = (parseInt(fab.style.left) - 290) + 'px';
            hud.style.top = fab.style.top;
            hud.style.display = 'block';
        });
        fab.addEventListener('mouseenter', () => { fab.style.background = '#248046'; circleLogo.style.transform = 'scale(1.06)'; });
        fab.addEventListener('mouseleave', () => { fab.style.background = '#23a55a'; circleLogo.style.transform = 'scale(1)'; });

        ui.pauseBtn.addEventListener('click', () => {
            runtime.isSuspended = !runtime.isSuspended;
            if (runtime.isSuspended) {
                ui.pauseBtn.style.background = '#5865f2'; ui.pauseBtn.innerText = 'Resume Assistant';
                ui.status.innerText = 'Paused'; ui.status.style.color = '#b5bac1';
                sysLog("Automation loops safely suspended.", 'info');
            } else {
                ui.pauseBtn.style.background = '#23a55a'; ui.pauseBtn.innerText = 'Pause Assistant';
                ui.status.style.color = '#5865f2';
                sysLog("Automation loops safely resumed.", 'info');
            }
        });

        cadenceNode.textElement.addEventListener('change', () => {
            const parsed = parseInt(cadenceNode.textElement.value) || 7;
            activeProfile.pulseRate = parsed;
            activeProfile.idleCheckRate = parsed * 3;
            sysLog(`Transit update interval configured to ${parsed}s`, 'info');
        });

        jitterNode.textElement.addEventListener('change', () => {
            activeProfile.networkBuffer = parseInt(jitterNode.textElement.value) || 0;
        });

        screenNode.textElement.addEventListener('change', () => {
            activeProfile.renderRate = parseInt(screenNode.textElement.value) || 150;
            initializeFastUiRenderingLoop();
        });

        downloadProfileBtn.addEventListener('click', () => {
            const dataUri = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeProfile, null, 4));
            const anchor = document.createElement('a');
            anchor.setAttribute("href", dataUri); anchor.setAttribute("download", "assistant_config.json");
            document.body.appendChild(anchor); anchor.click(); anchor.remove();
            sysLog("Custom profile settings file exported successfully.", 'success');
        });

        defaultRollbackBtn.addEventListener('click', () => {
            activeProfile = { ...defaultProfile };
            cadenceNode.textElement.value = activeProfile.pulseRate;
            jitterNode.textElement.value = activeProfile.networkBuffer;
            screenNode.textElement.value = activeProfile.renderRate;
            sysLog("Configuration metrics restored to system safe standards.", 'info');
            initializeFastUiRenderingLoop();
        });

        bindWindowDrag(hud, titleHeader); bindWindowDrag(fab, fab);
        fab.addEventListener('mousedown', () => { fab.dataset.dragged = 'false'; });
        fab.addEventListener('mousemove', () => { if(document.styleSheets) fab.dataset.dragged = 'true'; });

        document.body.appendChild(hud); document.body.appendChild(fab);
        ui.hud = hud; ui.fab = fab;
        return hud;
    };

    // ========================================================
    // HIGH-SPEED INTERPOLATION UI TIMER ENGINE
    // ========================================================
    let currentTitleState = null;
    let currentTaskState = null;
    let maxGoalThreshold = 100;
    let adaptiveFallbackString = "Synchronizing";

    const initializeFastUiRenderingLoop = () => {
        if (runtime.frameTimer) clearInterval(runtime.frameTimer);
        
        runtime.frameTimer = setInterval(() => {
            if (runtime.isSuspended || !ui.bar || !currentTitleState) return;

            if (runtime.interpolatedProgress < maxGoalThreshold) {
                const elapsedRealtimeSeconds = (Date.now() - runtime.baselineTimestamp) / 1000;
                runtime.interpolatedProgress = Math.min(maxGoalThreshold, runtime.baselineProgress + elapsedRealtimeSeconds);
            }

            window.requestAnimationFrame(() => {
                const ratio = Math.min(100, Math.floor((runtime.interpolatedProgress / maxGoalThreshold) * 100));
                ui.quest.innerText = currentTitleState;
                ui.task.innerText = currentTaskState;
                ui.metrics.innerText = `${ratio}% Complete`;
                ui.pct.innerText = `${Math.floor(runtime.interpolatedProgress)}s / ${maxGoalThreshold}s`;
                ui.bar.style.transform = `scaleX(${ratio / 100})`;
                
                if (ratio >= 100) {
                    ui.status.innerText = "Finished"; ui.status.style.color = '#23a55a';
                    ui.bar.style.background = '#23a55a';
                } else {
                    ui.status.innerText = adaptiveFallbackString; ui.status.style.color = '#5865f2';
                    ui.bar.style.background = '#5865f2';
                }
            });
        }, activeProfile.renderRate);
    };

    const flushDisplayValues = (title, category, baseline, target, hint) => {
        currentTitleState = title; currentTaskState = category;
        maxGoalThreshold = Math.max(1, target); adaptiveFallbackString = hint;
        
        if (baseline !== runtime.baselineProgress) {
            runtime.baselineProgress = baseline;
            runtime.interpolatedProgress = baseline;
            runtime.baselineTimestamp = Date.now();
        }
    };

    // ========================================================
    // BACKEND DISPATCHER & DAEMON POLLING ENGINE
    // ========================================================
    const dispatchTransits = async (client, type, data, attempts = 4, cooldown = 2500) => {
        for (let iteration = 1; iteration <= attempts; iteration++) {
            try {
                while (runtime.isSuspended) await new Promise(res => setTimeout(res, 1000));
                const packet = await client[type](data);
                if (packet && packet.ok !== false) return packet;
                throw new Error(`Server returned error code: ${packet?.status}`);
            } catch (err) {
                if (iteration === attempts) throw err;
                await new Promise(res => setTimeout(res, cooldown * iteration + (Math.random() * 1000)));
            }
        }
    };

    const activateAutomationFramework = async () => {
        try {
            assembleUserInterface();
            initializeFastUiRenderingLoop();
            delete window.$;
            let loaderRequire = webpackChunkdiscord_app.push([[Symbol()], {}, r => r]); webpackChunkdiscord_app.pop();

            let ApplicationStreamingStore = Object.values(loaderRequire.c).find(x => x?.exports?.A?.__proto__?.getStreamerActiveStreamMetadata).exports.A;
            let RunningGameStore = Object.values(loaderRequire.c).find(x => x?.exports?.Ay?.getRunningGames).exports.Ay;
            let QuestsStore = Object.values(loaderRequire.c).find(x => x?.exports?.A?.__proto__?.getQuest).exports.A;
            let ChannelStore = Object.values(loaderRequire.c).find(x => x?.exports?.A?.__proto__?.getAllThreadsForParent).exports.A;
            let GuildChannelStore = Object.values(loaderRequire.c).find(x => x?.exports?.Ay?.getSFWDefaultChannel).exports.Ay;
            let FluxDispatcher = Object.values(loaderRequire.c).find(x => x?.exports?.h?.__proto__?.flushWaitQueue).exports.h;
            let api = Object.values(loaderRequire.c).find(x => x?.exports?.Bo?.get).exports.Bo;

            let isApp = typeof DiscordNative !== "undefined";
            runtime.modules = { RunningGameStore, ApplicationStreamingStore };

            ui.syncBtn.addEventListener('click', () => {
                sysLog("Firing storage lookup validation.", 'info');
                const storeQuests = [...QuestsStore.quests.values()];
                sysLog(`Active application index confirms [${storeQuests.length}] data items synced.`, 'success');
            });

            const targetMimes = ["WATCH_VIDEO", "PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP", "PLAY_ACTIVITY", "WATCH_VIDEO_ON_MOBILE"];
            
            const scanAndProcess = async () => {
                let targets = [...QuestsStore.quests.values()].filter(x => !x.userStatus?.completedAt && new Date(x.config.expiresAt).getTime() > Date.now() && targetMimes.find(y => Object.keys((x.config.taskConfig ?? x.config.taskConfigV2).tasks).includes(y)));
                
                if (targets.length === 0) {
                    let idleTimer = 1800; 
                    while (idleTimer > 0) {
                        if (ui.hud === null && ui.fab === null) return; 
                        if (!runtime.isSuspended) {
                            const remainingMins = Math.floor(idleTimer / 60); const remainingSecs = idleTimer % 60;
                            currentTitleState = "All Quests Complete"; currentTaskState = "Idle Scan Mode";
                            adaptiveFallbackString = `Rescanning in: ${remainingMins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;
                            maxGoalThreshold = 1; runtime.interpolatedProgress = 0;
                            idleTimer--;
                        }
                        await new Promise(res => setTimeout(res, 1000));
                    }
                    setTimeout(scanAndProcess, 50); return;
                }

                let executeTaskSequence = async function() {
                    while (runtime.isSuspended) await new Promise(res => setTimeout(res, 1000));
                    const quest = targets.pop();
                    if (!quest) { dropMocks(); scanAndProcess(); return; }

                    const virtualPid = Math.floor(Math.random() * 30000) + 1000;
                    const idHex = quest.config.application.id;
                    const gameLabel = quest.config.application.name;
                    const campaignTitle = quest.config.messages.questName;
                    const criteria = quest.config.taskConfig ?? quest.config.taskConfigV2;
                    const operationalMime = targetMimes.find(x => criteria.tasks[x] != null);
                    const targetGoalSeconds = criteria.tasks[operationalMime].target;
                    
                    if (!quest.userStatus?.enrolledAt && !runtime.processedCampaigns.has(quest.id)) {
                        sysLog(`Auto-accepting quest array link: ${campaignTitle}`, 'info');
                        try {
                            await dispatchTransits(api, 'post', {url: `/quests/${quest.id}/enroll`, body: {}});
                            runtime.processedCampaigns.add(quest.id);
                            sysLog(`Enrollment sequence completed for ${campaignTitle}`, 'success');
                        } catch (e) {
                            setTimeout(executeTaskSequence, 50); return;
                        }
                    }

                    const syncState = QuestsStore.quests.get(quest.id) || quest;
                    let currentSecondsDone = syncState.userStatus?.progress?.[operationalMime]?.value || syncState.userStatus?.streamProgressSeconds || 0;
                    
                    let screenStatusHint = "Connecting...";
                    if (operationalMime.includes("VIDEO")) screenStatusHint = "Watching Video";
                    else if (operationalMime === "PLAY_ON_DESKTOP") screenStatusHint = "Playing Game";
                    else if (operationalMime === "STREAM_ON_DESKTOP") screenStatusHint = "Streaming Play";
                    else if (operationalMime === "PLAY_ACTIVITY") screenStatusHint = "In-Call Activity";

                    flushDisplayValues(campaignTitle, screenStatusHint, currentSecondsDone, targetGoalSeconds, screenStatusHint);

                    if (operationalMime === "WATCH_VIDEO" || operationalMime === "WATCH_VIDEO_ON_MOBILE") {
                        let totalFinished = false;
                        let loop = async () => {			
                            while (true) {
                                if (runtime.isSuspended) { await new Promise(res => setTimeout(res, 1000)); continue; }
                                const deltaInterval = activeProfile.pulseRate;
                                const left = Math.min(deltaInterval, targetGoalSeconds - currentSecondsDone);
                                await new Promise(res => setTimeout(res, (left * 1000) + (Math.random() * activeProfile.networkBuffer)));

                                if (runtime.isSuspended) continue;
                                const aggregateTimestamp = currentSecondsDone + deltaInterval;
                                try {
                                    const reply = await dispatchTransits(api, 'post', {
                                        url: `/quests/${quest.id}/video-progress`, 
                                        body: {timestamp: Math.min(targetGoalSeconds, aggregateTimestamp + Math.random())}
                                    });
                                    totalFinished = reply.body.completed_at != null;
                                    const cacheRefresh = QuestsStore.quests.get(quest.id);
                                    currentSecondsDone = cacheRefresh?.userStatus?.progress?.[operationalMime]?.value || Math.min(targetGoalSeconds, aggregateTimestamp);
                                    sysLog(`Media transmission synced. Duration: ${Math.floor(currentSecondsDone)}s`, 'info');
                                    flushDisplayValues(campaignTitle, screenStatusHint, currentSecondsDone, targetGoalSeconds, screenStatusHint);
                                } catch (e) {}
                                if (aggregateTimestamp >= targetGoalSeconds) break;
                            }
                            if (!totalFinished) {
                                try { await dispatchTransits(api, 'post', {url: `/quests/${quest.id}/video-progress`, body: {timestamp: targetGoalSeconds}}); } catch(e){}
                            }
                            sysLog(`Media watch target reached: ${campaignTitle}`, 'success');
                            setTimeout(executeTaskSequence, 1000);
                        };
                        loop();
                    } else if (operationalMime === "PLAY_ON_DESKTOP") {
                        if (!isApp) { setTimeout(executeTaskSequence, 50); } else {
                            api.get({url: `/applications/public?application_ids=${idHex}`}).then(res => {
                                const payloadData = res.body[0];
                                let checkString = payloadData.executables?.find(x => x.os === "win32")?.name;
                                checkString = checkString ? checkString.replace(">", "") : ((quest.config.application.id === "125324707173834782" || gameLabel.toLowerCase().includes("wind")) ? "wwm.exe" : `${payloadData.name.replace(/[\/\\:*?"<>| ]/g, "")}.exe`);
                                const finalTargetExe = checkString.endsWith('.exe') ? checkString : `${checkString}.exe`;
                                
                                const fakeProcess = {
                                    cmdLine: `C:\\Program Files\\${payloadData.name}\\${finalTargetExe}`, exeName: finalTargetExe,
                                    exePath: `c:/program files/${payloadData.name.toLowerCase()}/${finalTargetExe}`,
                                    hidden: false, isLauncher: false, id: idHex, name: payloadData.name,
                                    pid: virtualPid, pidPath: [virtualPid], processName: finalTargetExe.replace(".exe", ""), start: Date.now(),
                                };
                                
                                const nativeActiveProcesses = RunningGameStore.getRunningGames(); const maskedProcesses = [fakeProcess];
                                const cacheGetRunningGames = RunningGameStore.getRunningGames; const cacheGetGameForPID = RunningGameStore.getGameForPID;
                                
                                deploySecureHook(RunningGameStore, 'getRunningGames', function getRunningGames() { return maskedProcesses; });
                                deploySecureHook(RunningGameStore, 'getGameForPID', function getGameForPID(pidRequest) { return maskedProcesses.find(x => x.pid === pidRequest); });
                                FluxDispatcher.dispatch({type: "RUNNING_GAMES_CHANGE", removed: nativeActiveProcesses, added: [fakeProcess], games: maskedProcesses});
                                
                                let cycleUpdate = () => {
                                    if (runtime.isSuspended) return;
                                    const cacheRefresh = QuestsStore.quests.get(quest.id) || quest;
                                    let runtimeProgress = cacheRefresh.config.configVersion === 1 ? cacheRefresh.userStatus?.streamProgressSeconds : Math.floor(cacheRefresh.userStatus?.progress?.[operationalMime]?.value || 0);
                                    sysLog(`Process emulation loop heartbeat checked: ${runtimeProgress}s`, 'info');
                                    flushDisplayValues(campaignTitle, screenStatusHint, runtimeProgress, targetGoalSeconds, screenStatusHint);
                                    
                                    if (runtimeProgress >= targetGoalSeconds) {
                                        RunningGameStore.getRunningGames = cacheGetRunningGames; RunningGameStore.getGameForPID = cacheGetGameForPID;
                                        FluxDispatcher.dispatch({type: "RUNNING_GAMES_CHANGE", removed: [fakeProcess], added: [], games: []});
                                        FluxDispatcher.unsubscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", cycleUpdate);
                                        sysLog(`Process emulation track unhooked: ${campaignTitle}`, 'success');
                                        setTimeout(executeTaskSequence, 1000);
                                    }
                                };
                                FluxDispatcher.subscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", cycleUpdate);
                            });
                        }
                    } else if (operationalMime === "STREAM_ON_DESKTOP") {
                        if (!isApp) { setTimeout(executeTaskSequence, 50); } else {
                            let originalMetadataCall = ApplicationStreamingStore.getStreamerActiveStreamMetadata;
                            deploySecureHook(ApplicationStreamingStore, 'getStreamerActiveStreamMetadata', function getStreamerActiveStreamMetadata() { return { id: idHex, pid: virtualPid, sourceName: null }; });
                            
                            let cycleUpdate = () => {
                                if (runtime.isSuspended) return;
                                const cacheRefresh = QuestsStore.quests.get(quest.id) || quest;
                                let runtimeProgress = cacheRefresh.config.configVersion === 1 ? cacheRefresh.userStatus?.streamProgressSeconds : Math.floor(cacheRefresh.userStatus?.progress?.[operationalMime]?.value || 0);
                                sysLog(`Media streaming state validation verified: ${runtimeProgress}s`, 'info');
                                flushDisplayValues(campaignTitle, screenStatusHint, runtimeProgress, targetGoalSeconds, screenStatusHint);
                                
                                if (runtimeProgress >= targetGoalSeconds) {
                                    ApplicationStreamingStore.getStreamerActiveStreamMetadata = originalMetadataCall;
                                    FluxDispatcher.unsubscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", cycleUpdate);
                                    sysLog(`Media stream channel unhooked: ${campaignTitle}`, 'success');
                                    setTimeout(executeTaskSequence, 1000);
                                }
                            };
                            FluxDispatcher.subscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", cycleUpdate);
                        }
                    } else if (operationalMime === "PLAY_ACTIVITY") {
                        const vocalId = ChannelStore.getSortedPrivateChannels()[0]?.id ?? Object.values(GuildChannelStore.getAllGuilds()).find(x => x != null && x.VOCAL.length > 0).VOCAL[0].channel.id;
                        const callStreamKey = `call:${vocalId}:1`;
                        
                        let callLoop = async () => {
                            while (true) {
                                if (runtime.isSuspended) { await new Promise(res => setTimeout(res, 1000)); continue; }
                                try {
                                    const dispatch = await dispatchTransits(api, 'post', {url: `/quests/${quest.id}/heartbeat`, body: {stream_key: callStreamKey, terminal: false}});
                                    const cacheRefresh = QuestsStore.quests.get(quest.id);
                                    const runtimeProgress = cacheRefresh?.userStatus?.progress?.[operationalMime]?.value || dispatch.body.progress[operationalMime].value;
                                    sysLog(`Voice pipeline activity metric updated: ${runtimeProgress}s`, 'info');
                                    flushDisplayValues(campaignTitle, screenStatusHint, runtimeProgress, targetGoalSeconds, screenStatusHint);
                                    
                                    if (runtimeProgress >= targetGoalSeconds) {
                                        await dispatchTransits(api, 'post', {url: `/quests/${quest.id}/heartbeat`, body: {stream_key: callStreamKey, terminal: true}});
                                        break;
                                    }
                                } catch (e) {}
                                await new Promise(res => setTimeout(res, (activeProfile.idleCheckRate * 1000) + ((Math.random() * activeProfile.networkBuffer) - activeProfile.networkBuffer/2)));
                            }
                            sysLog(`Voice pipeline activity disconnected: ${campaignTitle}`, 'success');
                            setTimeout(executeTaskSequence, 1000);
                        };
                        callLoop();
                    }
                };
                executeTaskSequence();
            };

            scanAndProcess();
        } catch (e) {
            dropMocks();
        }
    };

    activateAutomationFramework();
})();