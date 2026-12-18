' Auto-start the local workbench in the background and log output next to this script.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = scriptDir
logFile = scriptDir & "\workbench_startup.log"
command = "cmd /c ""python -u """ & scriptDir & "\start_workbench.py"" --no-open >> """ & logFile & """ 2>&1"""
shell.Run command, 0, False
