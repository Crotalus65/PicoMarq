using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using Microsoft.Win32;

namespace PicoMarQ.Windows
{
    // All paths below are relative to HKEY_CURRENT_USER. The extension keys and
    // RegisteredApplications are shared. Only our named values in them are ours.
    internal sealed class FileTypes
    {
        internal const string DisplayName = "PicoMarq";
        private const string PreviousName = "PicoMarQ (Markdown and text)";
        internal const string MarkdownId = "PicoMarQ.FileTypes.Markdown";
        internal const string TextId = "PicoMarQ.FileTypes.PlainText";
        // Fixed group IDs in the branded PicoMarQ.exe (scripts/windows-icon.cjs).
        internal const int MarkdownIconIndex = -43001;
        internal const int TextIconIndex = -43002;
        internal const string RegisteredApps = @"Software\RegisteredApplications";
        internal const string Capabilities = @"Software\PicoMarQ\FileTypesHelper\Capabilities";
        private const string Classes = @"Software\Classes\";
        private const string Marker = "PicoMarQFileTypesOwner";
        private const string PreviousOwner = "{0F72AF03-528F-4AB7-AFED-3F2C8B27FC7B}";
        private const string Owner = "{278F66DE-68CD-4289-8A51-C03BA72CDA6E}";
        private static readonly string[] PrivateRoots = { Classes + MarkdownId, Classes + TextId, Capabilities };
        private readonly RegistryKey hive;
        private readonly string mutexName;
        internal readonly string Editor;

        internal FileTypes(RegistryKey hive, string editor, string mutexName)
        {
            this.hive = hive;
            this.mutexName = mutexName;
            Editor = Path.GetFullPath(editor);
        }

        internal static bool Same(string a, string b)
        {
            return String.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        }

        private string ReadString(string key, string name)
        {
            using (RegistryKey k = hive.OpenSubKey(key))
                return k == null ? null : k.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames) as string;
        }

        private static string IconLocation(string file, int index = 0)
        {
            return "\"" + file + "\"," + index.ToString(CultureInfo.InvariantCulture);
        }
        private string OpenCommand { get { return "\"" + Editor + "\" \"%1\""; } }

        private sealed class Entry
        {
            internal readonly string Key, Name, Data;
            internal Entry(string key, string name, string data) { Key = key; Name = name; Data = data; }
        }

        private IEnumerable<Entry> TypeEntries(string extension, string id, string title, int iconIndex)
        {
            string key = Classes + id;
            yield return new Entry(key, Marker, Owner);
            yield return new Entry(key, "", title);
            yield return new Entry(key + @"\DefaultIcon", "", IconLocation(Editor, iconIndex));
            yield return new Entry(key + @"\shell\open\command", "", OpenCommand);
            yield return new Entry(key + @"\Application", "ApplicationName", DisplayName);
            yield return new Entry(key + @"\Application", "ApplicationIcon", IconLocation(Editor));
            yield return new Entry(Capabilities + @"\FileAssociations", extension, id);
            yield return new Entry(Classes + extension + @"\OpenWithProgids", id, "");
        }

        private List<Entry> Entries()
        {
            var entries = new List<Entry> {
                new Entry(Capabilities, Marker, Owner),
                new Entry(Capabilities, "ApplicationName", DisplayName),
                new Entry(Capabilities, "ApplicationDescription", "Open Markdown and plain-text documents in PicoMarQ."),
                new Entry(Capabilities, "ApplicationIcon", IconLocation(Editor))
            };
            entries.AddRange(TypeEntries(".md", MarkdownId, "Markdown document", MarkdownIconIndex));
            entries.AddRange(TypeEntries(".txt", TextId, "Plain text document", TextIconIndex));
            // Publish the new chooser entry after both document types are ready.
            entries.Add(new Entry(RegisteredApps, DisplayName, Capabilities));
            // Keep the ProgIDs selected by existing users. Retire only our old
            // chooser name, and only when it still points at our capabilities.
            if (Same(ReadString(RegisteredApps, PreviousName), Capabilities))
                entries.Add(new Entry(RegisteredApps, PreviousName, null));
            return entries;
        }

        private void CheckOwnership(IEnumerable<Entry> entries)
        {
            foreach (string path in PrivateRoots)
            {
                using (RegistryKey key = hive.OpenSubKey(path))
                {
                    if (key == null) continue;
                    string marker = key.GetValue(Marker) as string;
                    if (Same(marker, Owner) || Same(marker, PreviousOwner)) continue;
                    // An uninstall can leave someone else's extra values here.
                    // They can coexist with ours as long as the named entries are free.
                    foreach (Entry e in entries.Where(v => Same(v.Key, path)
                        || v.Key.StartsWith(path + "\\", StringComparison.OrdinalIgnoreCase)))
                    {
                        using (RegistryKey item = hive.OpenSubKey(e.Key))
                            if (item != null && item.GetValueNames().Contains(e.Name, StringComparer.OrdinalIgnoreCase))
                                throw new InvalidOperationException("Another registration already uses " + path + ".");
                    }
                }
            }
            using (RegistryKey key = hive.OpenSubKey(RegisteredApps))
            {
                if (key != null && key.GetValueNames().Contains(DisplayName, StringComparer.OrdinalIgnoreCase)
                    && !Same(key.GetValue(DisplayName) as string, Capabilities))
                    throw new InvalidOperationException("Another application already uses the registration name " + DisplayName + ".");
            }
        }

        private sealed class Snapshot
        {
            internal readonly Entry Entry;
            internal readonly bool Exists;
            internal readonly object Data;
            internal readonly RegistryValueKind Kind;

            internal Snapshot(RegistryKey key, Entry entry)
            {
                Entry = entry;
                Exists = key != null && key.GetValueNames().Contains(entry.Name, StringComparer.OrdinalIgnoreCase);
                if (Exists)
                {
                    Kind = key.GetValueKind(entry.Name);
                    Data = key.GetValue(entry.Name, null, RegistryValueOptions.DoNotExpandEnvironmentNames);
                    if (Kind == RegistryValueKind.None && Data == null) Data = new byte[0];
                    if (Data == null || Kind == RegistryValueKind.Unknown)
                        throw new InvalidOperationException("Windows could not read a value in " + entry.Key + ".");
                }
            }
        }

        private void DeleteValue(Entry entry)
        {
            using (RegistryKey key = hive.OpenSubKey(entry.Key, true))
                if (key != null) key.DeleteValue(entry.Name, false);
        }

        // Never remove extension keys, other applications' values or keys with
        // unfamiliar children. The parent Software\PicoMarQ may belong to the editor.
        private void CleanPrivateKeys(IEnumerable<Entry> entries)
        {
            var paths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (Entry entry in entries)
            {
                string owned = PrivateRoots.FirstOrDefault(r => Same(entry.Key, r)
                    || entry.Key.StartsWith(r + "\\", StringComparison.OrdinalIgnoreCase));
                if (owned == null) continue;
                for (string key = entry.Key; ; key = key.Substring(0, key.LastIndexOf('\\')))
                {
                    paths.Add(key);
                    if (Same(key, owned)) break;
                }
            }
            paths.Add(@"Software\PicoMarQ\FileTypesHelper");
            foreach (string path in paths.OrderByDescending(s => s.Length))
            {
                using (RegistryKey k = hive.OpenSubKey(path))
                    if (k == null || k.ValueCount != 0 || k.SubKeyCount != 0) continue;
                hive.DeleteSubKey(path, false);
            }
        }

        internal bool Register()
        {
            if (!File.Exists(Editor)) throw new FileNotFoundException("The PicoMarQ executable could not be found.", Editor);
            using (var mutex = new Mutex(false, mutexName))
            {
                bool entered;
                try { entered = mutex.WaitOne(TimeSpan.FromSeconds(10)); }
                catch (AbandonedMutexException) { entered = true; }
                if (!entered) throw new InvalidOperationException("Another copy of PicoMarQ is updating file associations. Try again in a moment.");
                try { return ChangeValues(); }
                finally { mutex.ReleaseMutex(); }
            }
        }

        private bool ChangeValues()
        {
            var entries = Entries();
            CheckOwnership(entries);
            var changes = new List<Snapshot>();
            try
            {
                foreach (Entry e in entries)
                {
                    Snapshot old;
                    using (RegistryKey key = hive.OpenSubKey(e.Key)) old = new Snapshot(key, e);
                    if (e.Data != null)
                    {
                        if (old.Kind == RegistryValueKind.String && String.Equals(old.Data as string, e.Data, StringComparison.Ordinal)) continue;
                        using (RegistryKey key = hive.CreateSubKey(e.Key))
                            key.SetValue(e.Name, e.Data, RegistryValueKind.String);
                    }
                    else
                    {
                        if (!old.Exists) continue;
                        DeleteValue(e);
                    }
                    changes.Add(old);
                }
                return changes.Count != 0;
            }
            catch (Exception failure)
            {
                var errors = new List<Exception> { failure };
                changes.Reverse();
                foreach (Snapshot old in changes)
                {
                    try
                    {
                        if (!old.Exists) DeleteValue(old.Entry);
                        else using (RegistryKey key = hive.CreateSubKey(old.Entry.Key))
                            key.SetValue(old.Entry.Name, old.Data, old.Kind);
                    }
                    catch (Exception rollbackError) { errors.Add(rollbackError); }
                }
                try { CleanPrivateKeys(entries); }
                catch (Exception cleanupError) { errors.Add(cleanupError); }
                if (errors.Count > 1)
                    throw new AggregateException("Windows could not finish restoring the registration. Reopen File associations after resolving the registry error.", errors);
                throw;
            }
        }
    }
}
