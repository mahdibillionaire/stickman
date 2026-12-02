import os
import sys
import subprocess
import json
import re

# Guarantee repository root and working directory are on Python search path
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for p in [REPO_ROOT, os.getcwd()]:
    if p and p not in sys.path:
        sys.path.insert(0, p)

def safe_filename(name: str) -> str:
    if not name: return ""
    name = re.sub(r'[^a-zA-Z0-9 \-_]', '', name)
    return re.sub(r'\s+', ' ', name).strip()

action_type = os.environ.get("ACTION_TYPE")
channel_name = os.environ.get("CHANNEL_NAME")
if channel_name:
    channel_name = channel_name.strip().strip("'\"")
drive_base_dir = os.environ.get("DRIVE_BASE_DIR", "chimp_fi_pipeline")
if drive_base_dir:
    drive_base_dir = drive_base_dir.strip().strip("'\"")
else:
    drive_base_dir = "chimp_fi_pipeline"
topic = os.environ.get("TOPIC")
is_ci = os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("DEBUG_ORCHESTRATOR", "false").lower() != "true"

print(f"=== CLOUD ORCHESTRATOR START ===")
print(f"Action: {action_type}")
print(f"Channel: {channel_name}")
print(f"Drive Base: {drive_base_dir}")
if is_ci:
    print("Topic: [PROTECTED RUNNER EXECUTION]")
else:
    print(f"Topic: {topic}")

# 1. Download Core Scripts
print("Downloading core scripts from Google Drive...")
ready_to_render = os.environ.get("READY_TO_RENDER", "false") == "true"
skip_profile = os.environ.get("SKIP_PROFILE", "false") == "true"
skip_prep = os.environ.get("SKIP_PREP", "false") == "true"

if ready_to_render:
    print("\n[SUCCESS] Pipeline is 100% READY TO RENDER!")
    print("          Bypassing all downloading and generation steps in Job 1.")
    print("          Exiting successfully to trigger the 18-Machine Render Matrix!")
    
    # We still need to write output variables so Job 2 knows what to render
    vault_name = safe_filename(topic)
    total_frames = "0"
    
    # Try to read the timeline directly from Drive to count frames
    try:
        result = subprocess.run(["rclone", "cat", f"data:{drive_base_dir}/channels/{channel_name}/to upload/{topic}/master_timeline.json"], stdout=open("timeline.json", "w"), check=False)
        if result.returncode != 0:
            subprocess.run(["rclone", "cat", f"data:{drive_base_dir}/public/channels/{channel_name}/{topic}/master_timeline.json"], stdout=open("timeline.json", "w"), check=True)
            
        with open("timeline.json", "r") as f:
            data = json.load(f)
            total_ms = data.get("meta", data.get("metadata", {})).get("total_duration_ms")
            if total_ms:
                total_frames = str(round((total_ms / 1000) * 30) + 60)
            else:
                total_frames = "360"
    except Exception as e:
        print(f"Failed to calculate frames from drive: {e}")
        
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"vault_name={vault_name}\n")
            f.write(f"total_frames={total_frames}\n")
            
    print("=== CLOUD ORCHESTRATOR COMPLETE ===")
    sys.exit(0)

# ── EXIT RAMP 2: Timeline exists, assets need downloading ──────────────────────
# skip_prep=true means master_timeline.json already exists on Drive.
# We do NOT need to re-run ChatGPT, TTS, or Gemini. Just pass through vault_name
# so download_matrix and brain_finish_job can pick it up.
if skip_prep:
    print("\n[SKIP_PREP] master_timeline.json already exists on Drive!")
    print("            Skipping ChatGPT scriptwriter + Gemini orchestration entirely.")
    print("            download_matrix will handle asset downloading.")
    
    vault_name = safe_filename(topic)
    total_frames = "0"
    
    try:
        result = subprocess.run(["rclone", "cat", f"data:{drive_base_dir}/public/channels/{channel_name}/{topic}/master_timeline.json"], stdout=open("timeline.json", "w"), check=False)
        if result.returncode != 0:
            subprocess.run(["rclone", "cat", f"data:{drive_base_dir}/channels/{channel_name}/to upload/{topic}/master_timeline.json"], stdout=open("timeline.json", "w"), check=True)
            
        with open("timeline.json", "r") as f:
            data = json.load(f)
            total_ms = data.get("meta", data.get("metadata", {})).get("total_duration_ms")
            if total_ms:
                total_frames = str(round((total_ms / 1000) * 30) + 60)
            else:
                total_frames = "360"
    except Exception as e:
        print(f"[SKIP_PREP] Warning: Could not read timeline frames: {e}")
        total_frames = "360"
    
    # Write vault manifest for downstream jobs
    with open("generated_vault.txt", "w") as f:
        f.write(vault_name)
    
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"vault_name={vault_name}\n")
            f.write(f"total_frames={total_frames}\n")
    
    print(f"    vault_name={vault_name}, total_frames={total_frames}")
    print("=== CLOUD ORCHESTRATOR COMPLETE (SKIP_PREP) ===")
    sys.exit(0)

rclone_cmd = [
    "rclone", "copy", f"engine:{drive_base_dir}", ".",
    "--exclude", "topics.txt", "--exclude", "*.bak", "--exclude", "_archive_reaction/**",
    "--exclude", "node_modules/**", "--exclude", "out/**", "--exclude", "src/**", "--exclude", "*.mp4", "--exclude", "requirements.txt",
    "--exclude", "DELETE_THIS_WHEN_SELLING_firefox_profile/**", "--exclude", "firefox_stealth_profile/**", "--exclude", "gemini_selenium_profile/**", "--exclude", "ChatTTS_Models/**",
    "--exclude", "channels/**", "--exclude", "public/channels/**", "--exclude", "error_dumps/**",
    "--transfers", "16", "--checkers", "16", "--tpslimit", "10", "--tpslimit-burst", "10", "--contimeout", "60s", "--retries", "5"
]

if skip_profile:
    print("  [*] SKIP_PROFILE is true. Excluding browser profile from download.")
    rclone_cmd.extend(["--exclude", "gemini_selenium_profile/**"])

subprocess.run(rclone_cmd, check=True)

# 2. Setup Python environment
print("Installing Python dependencies...")
if os.path.exists("requirements.txt"):
    subprocess.run(["pip", "install", "-r", "requirements.txt"], check=True)
else:
    # Fallback to essential packages
    subprocess.run(["pip", "install", "playwright", "requests", "openai", "moviepy", "pydub", "pyperclip"], check=True)

try:
    import google.antigravity
except ImportError:
    print("[*] Installing google-antigravity for Phase 1 research...")
    subprocess.run(["pip", "install", "-q", "google-antigravity"], check=False)

subprocess.run(["playwright", "install", "chromium"], check=True)

# 3. Formulate Input Overrides for the scripts
if not topic and action_type in ["CREATE_FRESH", "CREATE_AUTOMATIC"]:
    print(f"[*] Topic is empty. Auto-popping from Google Drive queue for channel '{channel_name}'...")
    if os.path.exists("topics.txt"):
        try:
            os.remove("topics.txt")
        except Exception:
            pass

    # Strictly copy the target channel's own topics.txt using copyto
    subprocess.run([
        "rclone", "copyto",
        f"data:{drive_base_dir}/channels/{channel_name}/topics.txt",
        "topics.txt",
        "--retries", "3", "--contimeout", "30s"
    ], check=False)
    
    lines = []
    if os.path.exists("topics.txt") and os.path.getsize("topics.txt") > 0:
        with open("topics.txt", "r", encoding="utf-8") as f:
            lines = [l.strip() for l in f.readlines() if l.strip()]

    if lines:
        topic = lines[0]
        remaining = lines[1:]
        with open("topics.txt", "w", encoding="utf-8") as f:
            f.write("\n".join(remaining) + ("\n" if remaining else ""))
        if is_ci:
            print(f"[+] Successfully popped topic from queue for '{channel_name}' ({len(remaining)} remaining in queue)")
        else:
            print(f"[+] Successfully popped topic for '{channel_name}': '{topic}' ({len(remaining)} remaining in queue)")
        
        # Immediately sync it back
        subprocess.run([
            "rclone", "copyto",
            "topics.txt",
            f"data:{drive_base_dir}/channels/{channel_name}/topics.txt",
            "--retries", "3", "--contimeout", "30s"
        ], check=True)
        print("[+] Channel queue file successfully updated on Google Drive.")
    else:
        print(f"[*] topics.txt for channel '{channel_name}' is empty or missing! Launching Antigravity Immortal Queue Engine (gemini-3.8-flash-high @ temp 1.15)...")
        try:
            from apex_radar_core import auto_refill_and_pop_topic
            topic = auto_refill_and_pop_topic(channel_name=channel_name, local_topics_path="topics.txt")
            if is_ci:
                print(f"[+] Immortal Queue Engine generated & popped winning topic for '{channel_name}'.")
            else:
                print(f"[+] Immortal Queue Engine generated & popped winning topic for '{channel_name}': '{topic}'")
        except Exception as e:
            print(f"[!] Immortal Queue Engine error: {e}")
            import traceback
            traceback.print_exc()
            sys.exit(1)
        
    action_type = "CREATE_FRESH"

override_string = ""
if action_type == "CREATE_FRESH":
    override_string = f"1|||{topic}|||1" # 1: Start fresh, topic, 1: Confirm
elif action_type == "CREATE_AUTOMATIC":
    override_string = f"2|||1" # 2: Start automatic, 1: Confirm
elif action_type == "RESUME":
    override_string = f"3|||{topic}|||1" # 3: Select topic, {topic}: the exact topic string, 1: Resume

os.environ["CLOUD_OVERRIDE_INPUTS"] = override_string
os.environ["ACTION_TYPE"] = action_type
if topic:
    os.environ["TOPIC"] = topic
os.environ["GITHUB_ACTIONS"] = "true" # Triggers the CI check


# [Deep Fix for RESUME Mode] Download existing workspace so claude_scraper detects script.txt and skips Playwright!
if topic:
    safe_topic = safe_filename(topic)
    if is_ci:
        print(f"[*] Pre-fetching existing workspace for '{channel_name}' to bypass ChatGPT if resuming...")
    else:
        print(f"[*] Pre-fetching existing workspace for topic '{topic}' to bypass ChatGPT if resuming...")
    # Pre-create the directory on Drive AND locally so rclone doesn't error on fresh creations
    local_ws = f"public/channels/{channel_name}/{safe_topic}"
    os.makedirs(local_ws, exist_ok=True)
    subprocess.run(["rclone", "mkdir", f"data:{drive_base_dir}/public/channels/{channel_name}/{safe_topic}"], check=False)
    # Now safely download whatever exists (will be empty on fresh, populated on resume)
    subprocess.run(["rclone", "copy", f"data:{drive_base_dir}/public/channels/{channel_name}/{safe_topic}", local_ws], check=False)


# 4. Execute the pipeline
print("Executing Video Creation Pipeline...")
try:
    subprocess.run(["xvfb-run", "-a", "python", "-u", "claude_scraper.py"], check=True)
except subprocess.CalledProcessError as e:
    print(f"Pipeline failed with code {e.returncode}")
    sys.exit(1)

# 5. Read the actual vault that was processed (written by claude_scraper.py)
# claude_scraper.py writes generated_vault.txt the moment it locks in its vault.
# This is the single source of truth - no guesswork, no filesystem scanning.
vault_name = safe_filename(topic)  # default fallback if file doesn't exist
manifest_path = "generated_vault.txt"
if os.path.exists(manifest_path):
    with open(manifest_path, "r", encoding="utf-8") as f:
        read_vault = f.read().strip()
    if read_vault:
        vault_name = read_vault
        print(f"[+] Vault confirmed from manifest: '{vault_name}'")
        if vault_name != topic:
            print(f"    (Note: TOPIC input was '{topic}' — state machine processed '{vault_name}' from queue)")
    else:
        print(f"[!] generated_vault.txt was empty, falling back to TOPIC input: '{topic}'")
else:
    print(f"[!] generated_vault.txt not found — falling back to TOPIC input: '{topic}'")

# 5b. Fail closed before Drive sync / tts_matrix if script.txt was not generated
expected_script_path = f"public/channels/{channel_name}/{vault_name}/script.txt"
fallback_meta_script = f"channels/{channel_name}/to upload/{vault_name}/script.txt"
if (not os.path.exists(expected_script_path) or os.path.getsize(expected_script_path) < 40) and os.path.exists(fallback_meta_script) and os.path.getsize(fallback_meta_script) >= 40:
    import shutil
    os.makedirs(os.path.dirname(expected_script_path), exist_ok=True)
    shutil.copy2(fallback_meta_script, expected_script_path)
if not os.path.exists(expected_script_path) or os.path.getsize(expected_script_path) < 40:
    print(f"[!] FATAL: script.txt missing or too small at '{expected_script_path}' after pipeline run. Failing creation_job before tts_matrix.")
    sys.exit(1)

# 6. Immediately upload ALL generated files to Drive (don't wait for brain_job)
print(f"[+] Instant Drive Sync: Uploading '{vault_name}' assets to Google Drive NOW...")
try:
    # Upload public workspace (script.txt, thumbnail, any wavs already there)
    ws_path = f"public/channels/{channel_name}/{vault_name}"
    if os.path.isdir(ws_path):
        subprocess.run(["rclone", "copy", ws_path,
                        f"data:{drive_base_dir}/public/channels/{channel_name}/{vault_name}",
                        "--transfers", "16", "-v"], check=False)
        print(f"[+] Uploaded public workspace to Drive.")

    # Upload vault metadata folder (metadata.json, topics.txt, etc.)
    vault_meta = f"channels/{channel_name}/to upload/{vault_name}"
    if os.path.isdir(vault_meta):
        subprocess.run(["rclone", "copy", vault_meta,
                        f"data:{drive_base_dir}/channels/{channel_name}/to upload/{vault_name}",
                        "--transfers", "16", "-v"], check=False)
        print(f"[+] Uploaded vault metadata to Drive.")

    # Sync topics.txt if it was modified
    if os.path.exists("topics.txt"):
        subprocess.run(["rclone", "copyto", "topics.txt",
                        f"data:{drive_base_dir}/channels/{channel_name}/topics.txt"], check=False)
        print(f"[+] Synced topics.txt to Drive.")
except Exception as e:
    print(f"[!] Drive sync warning: {e}")

# 7. Extract Outputs for Render Matrix
total_frames = "0"
try:
    with open(f"public/channels/{channel_name}/{vault_name}/master_timeline.json", "r") as f:
        data = json.load(f)
        total_ms = data.get("meta", data.get("metadata", {})).get("total_duration_ms")
        if total_ms:
            total_frames = str(round((total_ms / 1000) * 30) + 60)
        else:
            total_frames = "360"
except Exception as e:
    print(f"[*] Note: master_timeline.json not yet generated (normal at this stage): {e}")
    total_frames = "0"

# Write to GitHub Outputs
if "GITHUB_OUTPUT" in os.environ:
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write(f"vault_name={vault_name}\n")
        f.write(f"total_frames={total_frames}\n")

print(f"[+] Outputs: vault_name='{vault_name}', total_frames='{total_frames}'")
print("=== CLOUD ORCHESTRATOR COMPLETE ===")
