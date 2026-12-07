using System;
using System.IO;
using Microsoft.Win32;
using PicoMarQ.Windows;

internal static class RegistrationTests
{
    private const string Classes = @"Software\Classes\";
    private const string Apps = @"Software\RegisteredApplications";
    private const string Cap = @"Software\PicoMarQ\FileTypesHelper\Capabilities";
    private const string OldName = "PicoMarQ (Markdown and text)";
    private const string ShortName = "PicoMarq";
    private const string OldOwner = "{0F72AF03-528F-4AB7-AFED-3F2C8B27FC7B}";
    private const string Marker = "PicoMarQFileTypesOwner";
    private const string Choice = @"Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\";
    private static int checks;

    private static void Check(bool ok, string reason) { if (!ok) throw new Exception(reason); checks++; }
    private static void Put(RegistryKey root, string key, string name, string data)
    {
        using (var k = root.CreateSubKey(key)) k.SetValue(name, data, RegistryValueKind.String);
    }
    private static string Read(RegistryKey root, string key, string name)
    {
        using (var k = root.OpenSubKey(key)) return k == null ? null : k.GetValue(name) as string;
    }
    private static void CheckTypes(RegistryKey root, string editor)
    {
        Check(Read(root, Apps, ShortName) == Cap, "Registered app name");
        Check(Read(root, Cap, "ApplicationName") == ShortName, "Exact chooser label");
        foreach (string ext in new[]{".md", ".txt"})
        {
            string id = ext == ".md" ? "PicoMarQ.FileTypes.Markdown" : "PicoMarQ.FileTypes.PlainText";
            string key = Classes + id;
            Check(Read(root, Cap + @"\FileAssociations", ext) == id, "Stable ProgID " + ext);
            Check(Read(root, key + @"\DefaultIcon", "") == "\"" + editor + "\"," + (ext == ".md" ? "-43001" : "-43002"), "Document icon " + ext);
            Check(Read(root, key + @"\shell\open\command", "") == "\"" + editor + "\" \"%1\"", "Open command " + ext);
            Check(Read(root, key + @"\Application", "ApplicationName") == ShortName, "Application name " + ext);
            Check(Read(root, key + @"\Application", "ApplicationIcon") == "\"" + editor + "\",0", "Chooser icon " + ext);
            Check(Read(root, Classes + ext + @"\OpenWithProgids", id) == "", "Open With " + ext);
            Check(Read(root, Classes + ext + @"\OpenWithProgids", "Other.Editor") == "", "Other candidates survive " + ext);
            Check(Read(root, Classes + ext, "") == "Other.Editor", "Extension default survives " + ext);
            Check(Read(root, Choice + ext + @"\UserChoice", "ProgId") == (ext == ".md" ? id : "Other.Editor"), "User choice survives " + ext);
            Check(Read(root, Choice + ext + @"\UserChoice", "Hash") == "fixture", "User choice hash survives " + ext);
        }
    }
    private static void Run(RegistryKey root, string folder, string token, bool legacy)
    {
        string editor = Path.Combine(folder, "PicoMarQ.exe");
        var registration = new FileTypes(root, editor, "PicoMarq.Tests." + token);
        foreach (string ext in new[]{".md", ".txt"})
        {
            Put(root, Classes + ext, "", "Other.Editor");
            Put(root, Classes + ext + @"\OpenWithProgids", "Other.Editor", "");
            Put(root, Choice + ext + @"\UserChoice", "ProgId", ext == ".md" ? "PicoMarQ.FileTypes.Markdown" : "Other.Editor");
            Put(root, Choice + ext + @"\UserChoice", "Hash", "fixture");
        }
        if (legacy)
        {
            foreach (string key in new[]{Cap, Classes + "PicoMarQ.FileTypes.Markdown", Classes + "PicoMarQ.FileTypes.PlainText"})
                Put(root, key, Marker, OldOwner);
            Put(root, Apps, OldName, Cap);
            Put(root, Cap, "ApplicationName", OldName);
            Put(root, Classes + @"PicoMarQ.FileTypes.Markdown\DefaultIcon", "", "\"old helper.exe\",-102");
            Put(root, Classes + @"PicoMarQ.FileTypes.PlainText\DefaultIcon", "", "\"old helper.exe\",0");
        }
        Check(registration.Register(), "Initial registration changes the registry");
        CheckTypes(root, editor);
        Check(Read(root, Apps, OldName) == null, "No duplicate chooser entry");
        Check(!registration.Register(), "An unchanged launch makes no further changes");
        string moved = Path.Combine(folder, "Moved & renamed (é)");
        Directory.CreateDirectory(moved);
        string newPath = Path.Combine(moved, "PicoMarQ.exe");
        File.WriteAllText(newPath, "test");
        var second = new FileTypes(root, newPath, "PicoMarq.Tests." + token);
        Check(second.Register(), "New portable path is registered");
        CheckTypes(root, newPath);
        Put(root, Apps, OldName, @"Software\SomeoneElse\Capabilities");
        Check(!second.Register() && Read(root, Apps, OldName) == @"Software\SomeoneElse\Capabilities", "Foreign entry is retained");
        Put(root, Apps, ShortName, @"Software\SomeoneElse\Capabilities");
        try { registration.Register(); throw new Exception("Overwrote a competing registration"); } catch (InvalidOperationException) {}
        Check(Read(root, Classes + @"PicoMarQ.FileTypes.Markdown\DefaultIcon", "") == "\"" + newPath + "\",-43001", "Conflict leaves original registration intact");
    }
    private static void Main()
    {
        string token = Guid.NewGuid().ToString("N");
        string folder = Path.Combine(Path.GetTempPath(), "PicoMarQ % & Δ, " + token);
        string key = @"Software\PicoMarQIsolatedTests-" + token;
        Directory.CreateDirectory(folder);
        File.WriteAllText(Path.Combine(folder, "PicoMarQ.exe"), "test");
        try
        {
            using (var fresh = Registry.CurrentUser.CreateSubKey(key + @"\Fresh")) Run(fresh, folder, token, false);
            using (var old = Registry.CurrentUser.CreateSubKey(key + @"\Existing")) Run(old, folder, token, true);
            Console.WriteLine("Passed " + checks + " file association checks.");
        }
        finally { Registry.CurrentUser.DeleteSubKeyTree(key, false); Directory.Delete(folder, true); }
    }
}
