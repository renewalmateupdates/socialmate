# Hands back the memory Linux keeps for files the server has already read
# (keep-running.sh says why). Nothing is deleted: a file asked for again is read
# from the disk again.
use strict;
use warnings;

my %call = (x86_64 => 221, aarch64 => 223);    # posix_fadvise, which the shell has no word for
chomp(my $machine = `uname -m`);
my $fadvise = $call{$machine} or exit 0;
my @folders = @ARGV;
while (defined(my $folder = shift @folders)) {
    opendir(my $list, $folder) or next;
    for my $name (readdir $list) {
        next if $name eq '.' or $name eq '..';
        my $path = "$folder/$name";
        next if -l $path;
        if (-d _) { push @folders, $path; next }
        open(my $file, '<', $path) or next;
        syscall($fadvise, fileno($file), 0, 0, 4);    # 4: won't be needed
    }
}
