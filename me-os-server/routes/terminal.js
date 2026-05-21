import { spawn } from 'child_process';

export function terminalRouter(ws) {
  let proc = null;

  ws.on('message', (data) => {
    const input = data.toString();

    // Ctrl+C to kill process
    if (input === '\x03' || input === 'exit\n') {
      if (proc) {
        proc.kill();
        proc = null;
        ws.send('\r\n\x1b[33m[process terminated]\x1b[0m\r\n');
      }
      return;
    }

    // First message: spawn interactive claude session
    if (!proc) {
      proc = spawn('claude', ['chat'], {
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env }
      });

      proc.stdout.on('data', (d) => ws.send(d.toString()));
      proc.stderr.on('data', (d) => ws.send('\x1b[31m' + d.toString() + '\x1b[0m'));

      proc.on('close', (code) => {
        ws.send(`\r\n\x1b[2m[exited with code ${code}]\x1b[0m\r\n`);
        proc = null;
      });

      // Send the first message after a short delay to let the process start
      setTimeout(() => {
        if (proc && proc.stdin.writable) {
          proc.stdin.write(input);
        }
      }, 500);
    } else {
      // Forward subsequent input to stdin
      if (proc && proc.stdin.writable) {
        proc.stdin.write(input);
      }
    }
  });

  ws.on('close', () => {
    if (proc) {
      proc.kill();
      proc = null;
    }
  });
}
