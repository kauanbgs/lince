// Guides about files and features: achievements, patches, CHD, the PS2 BIOS.
// Sources: docs.retroachievements.org, docs.mamedev.org/tools/chdman.html,
// pcsx2.net/docs/setup/bios (read in January 2027) and the app's own code.
import type { Guide } from "./types";

export const fileGuides: Guide[] = [
  {
    id: "achievements",
    text: {
      en: {
        slug: "retroachievements-guide",
        title: "RetroAchievements: how to get achievements in old games | Lince",
        description:
          "Earn achievements in SNES, PS1, PS2, GBA and other classics. How to create an account, what hardcore mode changes, and why a game shows no achievements.",
        h1: "How to earn achievements in old games",
        lede: "RetroAchievements adds trophies to games released long before trophies existed. It's free and made by fans.",
        sections: [
          ["What it is", [
            "A community writes achievements for classic games: finish a level without damage, find a secret, beat the boss with the weakest weapon. The emulator watches the game and unlocks them on your profile.",
          ]],
          ["Get started", [{ steps: [
            "Create a free account at retroachievements.org.",
            "In Lince, open Settings, then Achievements, and sign in.",
            "Open a game from a supported console. Its list of achievements appears after the first time you play.",
            "Play. A notice shows up each time you unlock one.",
          ] }]],
          ["Hardcore or not?", [
            "With hardcore on, you can't load save states, use cheats, rewind or use slow motion. In return, achievements count on the main leaderboard, and only hardcore earns a game's Mastery.",
            "With it off, you play as you like and still collect achievements. It's a good way to start, especially in games known for being unfair.",
          ]],
          ["Which consoles work in Lince", [
            "NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Mega Drive, Game Gear, PlayStation 1, PlayStation 2, PSP and arcade.",
          ]],
          ["The game shows no achievements?", [{ list: [
            "Achievements are tied to specific versions of a game. A different region or a modified file may not be recognized.",
            "Translations and hacks change the file, so they usually need their own set.",
            "Some games don't have a set yet. Check the game's page on the site.",
          ] }]],
        ],
        faq: [
          ["Does it cost anything?", "No. Creating an account and earning achievements is free."],
          ["Does Lince keep my password?", "No. It's used only to sign in, and Lince keeps just the session."],
          ["Can I earn achievements in a Party?", "Yes, but always without hardcore."],
        ],
      },
      "pt-BR": {
        slug: "como-usar-retroachievements",
        title: "RetroAchievements: como ganhar conquistas em jogos antigos | Lince",
        description:
          "Ganhe conquistas em clássicos de SNES, PS1, PS2, GBA e outros. Como criar a conta, o que muda no modo hardcore e por que um jogo aparece sem conquistas.",
        h1: "Como ganhar conquistas em jogos antigos",
        lede: "O RetroAchievements coloca troféus em jogos lançados muito antes de existirem troféus. É grátis e feito por fãs.",
        sections: [
          ["O que é", [
            "Uma comunidade cria conquistas para jogos clássicos: passar de fase sem levar dano, achar um segredo, vencer o chefe com a arma mais fraca. O emulador acompanha o jogo e libera cada uma no seu perfil.",
          ]],
          ["Como começar", [{ steps: [
            "Crie uma conta grátis em retroachievements.org.",
            "No Lince, abra Configurações, depois Conquistas, e entre com ela.",
            "Abra um jogo de um console compatível. A lista de conquistas aparece depois da primeira vez que você jogar.",
            "Jogue. Um aviso aparece a cada conquista.",
          ] }]],
          ["Hardcore ou não?", [
            "Com o hardcore ligado, não dá para carregar estados salvos, usar trapaças, rebobinar nem câmera lenta. Em troca, as conquistas contam no ranking principal, e só o hardcore dá a Maestria de um jogo.",
            "Desligado, você joga como quiser e ainda junta conquistas. É um bom começo, principalmente em jogos famosos por serem injustos.",
          ]],
          ["Quais consoles funcionam no Lince", [
            "NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Mega Drive, Game Gear, PlayStation 1, PlayStation 2, PSP e arcade.",
          ]],
          ["O jogo está sem conquistas?", [{ list: [
            "As conquistas valem para versões específicas do jogo. Outra região ou um arquivo modificado pode não ser reconhecido.",
            "Traduções e hacks mudam o arquivo, então costumam precisar de uma lista própria.",
            "Alguns jogos ainda não têm lista. Confira a página do jogo no site.",
          ] }]],
        ],
        faq: [
          ["Custa alguma coisa?", "Não. Criar a conta e ganhar conquistas é grátis."],
          ["O Lince guarda a minha senha?", "Não. Ela só é usada para entrar, e o Lince guarda apenas a sessão."],
          ["Dá para ganhar conquistas na Party?", "Sim, mas sempre sem o hardcore."],
        ],
      },
      es: {
        slug: "como-usar-retroachievements",
        title: "RetroAchievements: cómo ganar logros en juegos antiguos | Lince",
        description:
          "Gana logros en clásicos de SNES, PS1, PS2, GBA y más. Cómo crear la cuenta, qué cambia el modo hardcore y por qué un juego aparece sin logros.",
        h1: "Cómo ganar logros en juegos antiguos",
        lede: "RetroAchievements añade trofeos a juegos lanzados mucho antes de que existieran. Es gratis y lo hacen los fans.",
        sections: [
          ["Qué es", [
            "Una comunidad crea logros para juegos clásicos: pasar un nivel sin daño, encontrar un secreto, vencer al jefe con el arma más débil. El emulador sigue el juego y los desbloquea en tu perfil.",
          ]],
          ["Cómo empezar", [{ steps: [
            "Crea una cuenta gratis en retroachievements.org.",
            "En Lince, abre Configuración, luego Logros, e inicia sesión.",
            "Abre un juego de una consola compatible. Su lista de logros aparece después de la primera vez que juegas.",
            "Juega. Sale un aviso con cada logro.",
          ] }]],
          ["¿Hardcore o no?", [
            "Con el hardcore activado no puedes cargar estados guardados, usar trucos, rebobinar ni usar cámara lenta. A cambio, los logros cuentan en la clasificación principal, y solo el hardcore da la Maestría de un juego.",
            "Desactivado, juegas como quieras y sigues sumando logros. Es una buena forma de empezar, sobre todo en juegos famosos por injustos.",
          ]],
          ["Qué consolas funcionan en Lince", [
            "NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Mega Drive, Game Gear, PlayStation 1, PlayStation 2, PSP y arcade.",
          ]],
          ["¿El juego no muestra logros?", [{ list: [
            "Los logros valen para versiones concretas del juego. Otra región o un archivo modificado puede no reconocerse.",
            "Las traducciones y los hacks cambian el archivo, así que suelen necesitar su propia lista.",
            "Algunos juegos aún no tienen lista. Mira la página del juego en la web.",
          ] }]],
        ],
        faq: [
          ["¿Cuesta algo?", "No. Crear la cuenta y ganar logros es gratis."],
          ["¿Lince guarda mi contraseña?", "No. Solo se usa para iniciar sesión, y Lince guarda únicamente la sesión."],
          ["¿Puedo ganar logros en una Party?", "Sí, pero siempre sin hardcore."],
        ],
      },
    },
  },
  {
    id: "rom-patch",
    text: {
      en: {
        slug: "how-to-apply-rom-patch",
        title: "How to apply an IPS, BPS or xdelta patch to a ROM | Lince",
        description:
          "Installed a translation or ROM hack and it didn't work? Learn what IPS, BPS, UPS and xdelta are, how to find the right ROM version, and how to patch without ruining the original.",
        h1: "How to apply a translation or ROM hack",
        lede: "A patch contains only the changes. You join it to your own copy of the game to get the new version.",
        sections: [
          ["The four formats", [{ list: [
            "IPS: the oldest. It doesn't check the game, so it applies to the wrong file without complaining.",
            "BPS: the most common today. It checks whether the game is the right one before finishing.",
            "UPS: similar to BPS, seen in many Game Boy Advance hacks.",
            "xdelta: used in large games, from PS1, PSP, PS2 and Nintendo DS.",
          ] }]],
          ["First, the right ROM", [
            "Almost every failed patch is caused by the wrong version of the game. Read the text file that came with it and look for three things: the region, such as USA or Japan; the revision, such as Rev 1; and the checksum, a code like CRC32 or SHA-1.",
            "On Windows, this command shows a file's SHA-1, so you can compare:",
            { code: "certutil -hashfile \"game.sfc\" SHA1" },
          ]],
          ["Apply it in Lince", [{ steps: [
            "Add the original game to your library and open its page.",
            "Go to Translations and mods and import the patch. It can be inside a .zip or .7z.",
            "Lince makes a copy, applies the patch and adds the new version. Your original file doesn't change.",
            "Choose which version to open when you press Play.",
          ] }, "If the patch doesn't match the game, the copy is discarded and nothing is left behind."]],
          ["If the game opens with a black screen", [{ list: [
            "Check the version again. With IPS, this is almost always the reason.",
            "On Super Nintendo, old files may have an extra 512 bytes at the start, called a header. Some patches expect it and others don't.",
            "Apply the patch to the clean game, never on top of another patch, unless the author says so.",
          ] }]],
        ],
        faq: [
          ["Do my old saves work in the patched version?", "Only when the author says they do. By default, Lince keeps the new version's saves apart, so the original's are safe."],
          ["Can I share the patched game?", "No, because it contains the whole game. Share the patch, which only has the changes."],
          ["Do achievements work with translations?", "Usually not, unless RetroAchievements lists that translation as supported."],
        ],
      },
      "pt-BR": {
        slug: "como-aplicar-traducao-em-rom",
        title: "Como aplicar tradução em ROM: IPS, BPS e xdelta | Lince",
        description:
          "Baixou uma tradução ou ROM hack e não funcionou? Entenda o que são IPS, BPS, UPS e xdelta, como achar a versão certa da ROM e como aplicar sem estragar o jogo original.",
        h1: "Como aplicar uma tradução ou ROM hack",
        lede: "O patch traz só as mudanças. Você junta ele à sua cópia do jogo para ter a versão nova.",
        sections: [
          ["Os quatro formatos", [{ list: [
            "IPS: o mais antigo. Ele não confere o jogo, então se aplica no arquivo errado sem reclamar.",
            "BPS: o mais comum hoje. Confere se o jogo é o certo antes de terminar.",
            "UPS: parecido com o BPS, aparece em muitos hacks de Game Boy Advance.",
            "xdelta: usado em jogos grandes, de PS1, PSP, PS2 e Nintendo DS.",
          ] }]],
          ["Primeiro, a ROM certa", [
            "Quase todo patch que falha foi aplicado na versão errada do jogo. Leia o arquivo de texto que veio junto e procure três coisas: a região, como USA ou Japan; a revisão, como Rev 1; e o código de verificação, como CRC32 ou SHA-1.",
            "No Windows, este comando mostra o SHA-1 de um arquivo, para você comparar:",
            { code: "certutil -hashfile \"jogo.sfc\" SHA1" },
          ]],
          ["Aplique no Lince", [{ steps: [
            "Adicione o jogo original à biblioteca e abra a página dele.",
            "Vá em Traduções e mods e importe o patch. Ele pode estar dentro de um .zip ou .7z.",
            "O Lince faz uma cópia, aplica o patch e adiciona a versão nova. O seu arquivo original não muda.",
            "Escolha qual versão abrir ao apertar Jogar.",
          ] }, "Se o patch não servir para o jogo, a cópia é descartada e nada fica para trás."]],
          ["Se o jogo abrir com tela preta", [{ list: [
            "Confira a versão de novo. Com IPS, quase sempre é esse o motivo.",
            "No Super Nintendo, arquivos antigos podem ter 512 bytes a mais no começo, o chamado header. Alguns patches contam com ele, outros não.",
            "Aplique no jogo limpo, nunca por cima de outro patch, a não ser que o autor diga que pode.",
          ] }]],
        ],
        faq: [
          ["Os meus saves antigos funcionam na versão traduzida?", "Só quando o autor diz que sim. Por padrão, o Lince separa os saves da versão nova, então os do original ficam protegidos."],
          ["Posso compartilhar o jogo já traduzido?", "Não, porque ele contém o jogo inteiro. Compartilhe o patch, que só tem as mudanças."],
          ["As conquistas funcionam com tradução?", "Em geral não, a menos que o RetroAchievements liste aquela tradução como compatível."],
        ],
      },
      es: {
        slug: "como-aplicar-parche-a-rom",
        title: "Cómo aplicar un parche IPS, BPS o xdelta a una ROM | Lince",
        description:
          "¿Descargaste una traducción o ROM hack y no funcionó? Qué son IPS, BPS, UPS y xdelta, cómo encontrar la versión correcta de la ROM y cómo aplicar el parche sin dañar el original.",
        h1: "Cómo aplicar una traducción o un ROM hack",
        lede: "El parche solo contiene los cambios. Lo unes a tu copia del juego para obtener la nueva versión.",
        sections: [
          ["Los cuatro formatos", [{ list: [
            "IPS: el más antiguo. No comprueba el juego, así que se aplica al archivo equivocado sin avisar.",
            "BPS: el más común hoy. Comprueba que el juego sea el correcto antes de terminar.",
            "UPS: parecido a BPS, aparece en muchos hacks de Game Boy Advance.",
            "xdelta: se usa en juegos grandes, de PS1, PSP, PS2 y Nintendo DS.",
          ] }]],
          ["Primero, la ROM correcta", [
            "Casi todos los parches que fallan se aplicaron a la versión equivocada. Lee el archivo de texto que lo acompaña y busca tres cosas: la región, como USA o Japan; la revisión, como Rev 1; y el código de verificación, como CRC32 o SHA-1.",
            "En Windows, este comando muestra el SHA-1 de un archivo, para que lo compares:",
            { code: "certutil -hashfile \"juego.sfc\" SHA1" },
          ]],
          ["Aplícalo en Lince", [{ steps: [
            "Añade el juego original a tu biblioteca y abre su página.",
            "Ve a Traducciones y mods e importa el parche. Puede estar dentro de un .zip o .7z.",
            "Lince hace una copia, aplica el parche y añade la nueva versión. Tu archivo original no cambia.",
            "Elige qué versión abrir al pulsar Jugar.",
          ] }, "Si el parche no encaja con el juego, la copia se descarta y no queda nada."]],
          ["Si el juego se abre con la pantalla en negro", [{ list: [
            "Revisa otra vez la versión. Con IPS, casi siempre es el motivo.",
            "En Super Nintendo, los archivos antiguos pueden tener 512 bytes de más al principio, la llamada cabecera. Unos parches cuentan con ella y otros no.",
            "Aplícalo al juego limpio, nunca encima de otro parche, salvo que el autor diga que se puede.",
          ] }]],
        ],
        faq: [
          ["¿Mis partidas antiguas funcionan en la versión traducida?", "Solo cuando el autor lo dice. Por defecto, Lince separa las partidas de la nueva versión, así que las del original están a salvo."],
          ["¿Puedo compartir el juego ya traducido?", "No, porque contiene el juego completo. Comparte el parche, que solo tiene los cambios."],
          ["¿Los logros funcionan con traducciones?", "Por lo general no, salvo que RetroAchievements indique que esa traducción es compatible."],
        ],
      },
    },
  },
  {
    id: "iso-chd",
    text: {
      en: {
        slug: "convert-iso-to-chd",
        title: "How to convert ISO and BIN/CUE to CHD (PS1, PS2) | Lince",
        description:
          "Save disk space by converting PS1 and PS2 games to CHD with chdman, without losing quality. The right command for each console, whole folders at once, and how to go back.",
        h1: "How to convert ISO and BIN/CUE to CHD",
        lede: "CHD packs a disc game into one smaller file, and the emulator opens it directly. Nothing in the game is lost.",
        sections: [
          ["Why convert", [{ list: [
            "It takes less space. How much depends on the game: some shrink a lot, others barely.",
            "PS1 games with many .bin files become a single file.",
            "You don't need to extract it to play. PCSX2 and the PS1 emulators read CHD as it is.",
          ] }]],
          ["Get chdman", [
            "chdman is a free tool that comes with MAME. Download MAME from mamedev.org, extract it, and copy chdman.exe to the folder with your games. On Ubuntu and Debian, it's in the mame-tools package.",
            "Then open the terminal in that folder: on Windows, hold Shift, right-click an empty area and choose to open it there.",
          ]],
          ["PS1: use createcd", [
            "Always point at the .cue file, not the .bin:",
            { code: "chdman createcd -i \"game.cue\" -o \"game.chd\"" },
            "No .cue? Make one with our free generator before converting.",
          ]],
          ["PS2: use createdvd", [
            "Most PS2 games came on DVD, as a single .iso:",
            { code: "chdman createdvd -i \"game.iso\" -o \"game.chd\"" },
            "A few came on CD, usually as .bin and .cue. For those, use createcd.",
          ]],
          ["A whole folder at once", [
            "In the Windows Command Prompt (not PowerShell), this converts every .iso in the folder:",
            { code: "for %i in (*.iso) do chdman createdvd -i \"%i\" -o \"%~ni.chd\"" },
            "For PS1, replace *.iso with *.cue and createdvd with createcd.",
          ]],
          ["Check before deleting the original", [
            { code: "chdman verify -i \"game.chd\"" },
            "Open the game once too. To go back, use extractdvd for DVDs or extractcd for CDs:",
            { code: "chdman extractdvd -i \"game.chd\" -o \"game.iso\"" },
          ]],
        ],
        faq: [
          ["Does CHD lose quality?", "No. It's lossless compression: converting back returns the same data."],
          ["Is the game slower in CHD?", "Hardly. Decompressing uses a little of the processor, which only matters on very weak PCs."],
          ["Does CHD work for PSP?", "Many PSP emulators read it, but Lince opens PSP games as .iso, .cso and .pbp. Keep them in those formats."],
        ],
      },
      "pt-BR": {
        slug: "converter-iso-para-chd",
        title: "Como converter ISO e BIN/CUE para CHD (PS1 e PS2) | Lince",
        description:
          "Economize espaço convertendo jogos de PS1 e PS2 para CHD com o chdman, sem perder qualidade. O comando certo para cada console, pastas inteiras de uma vez e como desfazer.",
        h1: "Como converter ISO e BIN/CUE para CHD",
        lede: "O CHD junta um jogo de disco em um arquivo só, menor, que o emulador abre direto. Nada do jogo se perde.",
        sections: [
          ["Por que converter", [{ list: [
            "Ocupa menos espaço. Quanto, depende do jogo: alguns diminuem muito, outros quase nada.",
            "Jogos de PS1 com vários arquivos .bin viram um só.",
            "Não precisa extrair para jogar. O PCSX2 e os emuladores de PS1 leem o CHD direto.",
          ] }]],
          ["Pegue o chdman", [
            "O chdman é uma ferramenta grátis que vem com o MAME. Baixe o MAME em mamedev.org, extraia e copie o chdman.exe para a pasta dos jogos. No Ubuntu e no Debian, ele está no pacote mame-tools.",
            "Depois abra o terminal nessa pasta: no Windows, segure Shift, clique com o botão direito em uma área vazia e escolha abrir ali.",
          ]],
          ["PS1: use createcd", [
            "Aponte sempre para o arquivo .cue, não para o .bin:",
            { code: "chdman createcd -i \"jogo.cue\" -o \"jogo.chd\"" },
            "Não tem o .cue? Crie um no nosso gerador grátis antes de converter.",
          ]],
          ["PS2: use createdvd", [
            "A maioria dos jogos de PS2 veio em DVD, em um único .iso:",
            { code: "chdman createdvd -i \"jogo.iso\" -o \"jogo.chd\"" },
            "Alguns vieram em CD, quase sempre em .bin e .cue. Para eles, use createcd.",
          ]],
          ["Uma pasta inteira de uma vez", [
            "No Prompt de Comando do Windows (não no PowerShell), isto converte todos os .iso da pasta:",
            { code: "for %i in (*.iso) do chdman createdvd -i \"%i\" -o \"%~ni.chd\"" },
            "Para PS1, troque *.iso por *.cue e createdvd por createcd.",
          ]],
          ["Confira antes de apagar o original", [
            { code: "chdman verify -i \"jogo.chd\"" },
            "Abra o jogo uma vez também. Para voltar atrás, use extractdvd para DVD ou extractcd para CD:",
            { code: "chdman extractdvd -i \"jogo.chd\" -o \"jogo.iso\"" },
          ]],
        ],
        faq: [
          ["O CHD perde qualidade?", "Não. A compressão é sem perdas: ao converter de volta, os dados são os mesmos."],
          ["O jogo fica mais lento em CHD?", "Quase nada. Descompactar usa um pouco do processador, o que só importa em PCs muito fracos."],
          ["CHD funciona para PSP?", "Muitos emuladores de PSP leem, mas o Lince abre jogos de PSP em .iso, .cso e .pbp. Deixe nesses formatos."],
        ],
      },
      es: {
        slug: "convertir-iso-a-chd",
        title: "Cómo convertir ISO y BIN/CUE a CHD (PS1 y PS2) | Lince",
        description:
          "Ahorra espacio convirtiendo juegos de PS1 y PS2 a CHD con chdman, sin perder calidad. El comando correcto para cada consola, carpetas enteras de una vez y cómo deshacerlo.",
        h1: "Cómo convertir ISO y BIN/CUE a CHD",
        lede: "CHD guarda un juego de disco en un solo archivo más pequeño, que el emulador abre directamente. No se pierde nada del juego.",
        sections: [
          ["Por qué convertir", [{ list: [
            "Ocupa menos espacio. Cuánto depende del juego: algunos se reducen mucho, otros casi nada.",
            "Los juegos de PS1 con muchos archivos .bin quedan en uno solo.",
            "No hace falta extraerlo para jugar. PCSX2 y los emuladores de PS1 leen el CHD tal cual.",
          ] }]],
          ["Consigue chdman", [
            "chdman es una herramienta gratis que viene con MAME. Descarga MAME en mamedev.org, extráelo y copia chdman.exe a la carpeta de tus juegos. En Ubuntu y Debian está en el paquete mame-tools.",
            "Después abre la terminal en esa carpeta: en Windows, mantén Mayús, haz clic derecho en una zona vacía y elige abrirla ahí.",
          ]],
          ["PS1: usa createcd", [
            "Apunta siempre al archivo .cue, no al .bin:",
            { code: "chdman createcd -i \"juego.cue\" -o \"juego.chd\"" },
            "¿No tienes el .cue? Crea uno con nuestro generador gratis antes de convertir.",
          ]],
          ["PS2: usa createdvd", [
            "La mayoría de los juegos de PS2 venía en DVD, en un solo .iso:",
            { code: "chdman createdvd -i \"juego.iso\" -o \"juego.chd\"" },
            "Algunos venían en CD, casi siempre en .bin y .cue. Para esos, usa createcd.",
          ]],
          ["Una carpeta entera de una vez", [
            "En el Símbolo del sistema de Windows (no en PowerShell), esto convierte todos los .iso de la carpeta:",
            { code: "for %i in (*.iso) do chdman createdvd -i \"%i\" -o \"%~ni.chd\"" },
            "Para PS1, cambia *.iso por *.cue y createdvd por createcd.",
          ]],
          ["Comprueba antes de borrar el original", [
            { code: "chdman verify -i \"juego.chd\"" },
            "Abre también el juego una vez. Para volver atrás, usa extractdvd para DVD o extractcd para CD:",
            { code: "chdman extractdvd -i \"juego.chd\" -o \"juego.iso\"" },
          ]],
        ],
        faq: [
          ["¿CHD pierde calidad?", "No. La compresión es sin pérdidas: al convertir de vuelta, los datos son los mismos."],
          ["¿El juego va más lento en CHD?", "Apenas. Descomprimir usa un poco del procesador, algo que solo importa en PC muy modestos."],
          ["¿CHD sirve para PSP?", "Muchos emuladores de PSP lo leen, pero Lince abre los juegos de PSP en .iso, .cso y .pbp. Déjalos en esos formatos."],
        ],
      },
    },
  },
  {
    id: "ps2-bios",
    text: {
      en: {
        slug: "ps2-bios-guide",
        title: "PS2 BIOS: what it is and how to get it from your console | Lince",
        description:
          "Why PCSX2 asks for a BIOS, how to copy it from your own PlayStation 2 with a USB drive, which files you should end up with, and what to do when it isn't recognized.",
        h1: "PS2 BIOS: what it is and how to get yours",
        lede: "It's the system that starts the PlayStation 2. Without it, no PS2 game opens in PCSX2, and there's no free replacement.",
        sections: [
          ["Why you need to copy it", [
            "The BIOS belongs to Sony, so PCSX2 and Lince can't include it or say where to download it. The route the PCSX2 team recommends is copying it from your own console. You only do it once.",
          ]],
          ["What you need", [{ list: [
            "Your PlayStation 2, working.",
            "A USB drive formatted as FAT32, with an MBR partition table. Formatting erases what's on it.",
            "A way to run programs on the console: a memory card with FreeMcBoot, for fat models and most slim ones, or a blank DVD with FreeDVDBoot, for many slim models.",
            "biosdrain, the free program PCSX2 recommends for the copy.",
          ] }]],
          ["How to do it", [{ steps: [
            "Put biosdrain on the USB drive.",
            "Start the PS2 with FreeMcBoot or FreeDVDBoot and open uLaunchELF, the file manager that comes with them.",
            "Connect the USB drive, find biosdrain in it and run it.",
            "Wait for it to finish, then take the USB drive to the PC.",
            "Keep all the files together. The main one ends in .bin, or .rom0, and is about 4 MB.",
          ] }, "Neither method changes your console for good. The full guide, with downloads, is in the PCSX2 documentation: pcsx2.net/docs/setup/bios."]],
          ["Add it to Lince", [
            "Press Play on a PS2 game. Lince asks for the BIOS the first time: choose the .bin file or a .zip with it. It stays saved for every other game.",
          ]],
          ["If the BIOS isn't accepted", [{ list: [
            "The main file must end in .bin. If biosdrain named it .rom0, make a copy and change the ending.",
            "Check the size. A file with only a few KB is an incomplete copy.",
            "uLaunchELF doesn't see the USB drive? Try another one, preferably USB 2.0. For FreeDVDBoot, set the console's language to English.",
            "If the console has a modchip, turn it off and copy again. PCSX2 warns that an active chip can corrupt the copy.",
          ] }]],
        ],
        faq: [
          ["Does the BIOS region matter?", "Lince and PCSX2 start games from other regions with it. The region mostly changes the language of the console's own menu."],
          ["Do PS1 and PSP need a BIOS too?", "Not in Lince. Their emulators start games without one."],
          ["And the PS3?", "PS3 uses an official firmware that Sony offers on its site. Lince downloads it for you."],
        ],
      },
      "pt-BR": {
        slug: "bios-do-ps2",
        title: "BIOS do PS2: o que é e como tirar do seu console | Lince",
        description:
          "Por que o PCSX2 pede a BIOS, como copiá-la do seu próprio PlayStation 2 com um pendrive, quais arquivos devem aparecer e o que fazer quando ela não é reconhecida.",
        h1: "BIOS do PS2: o que é e como conseguir a sua",
        lede: "É o sistema que liga o PlayStation 2. Sem ela, nenhum jogo de PS2 abre no PCSX2, e não existe substituta livre.",
        sections: [
          ["Por que você precisa copiar", [
            "A BIOS é da Sony, então o PCSX2 e o Lince não podem incluir o arquivo nem indicar onde baixar. O caminho que a equipe do PCSX2 recomenda é copiar do seu próprio console. Você faz isso uma vez só.",
          ]],
          ["O que você precisa", [{ list: [
            "O seu PlayStation 2, funcionando.",
            "Um pendrive formatado em FAT32, com tabela de partição MBR. Formatar apaga o que há nele.",
            "Um jeito de rodar programas no console: um memory card com FreeMcBoot, para os modelos fat e a maioria dos slim, ou um DVD virgem com FreeDVDBoot, para muitos modelos slim.",
            "O biosdrain, programa grátis que o PCSX2 recomenda para a cópia.",
          ] }]],
          ["Como fazer", [{ steps: [
            "Coloque o biosdrain no pendrive.",
            "Ligue o PS2 com o FreeMcBoot ou o FreeDVDBoot e abra o uLaunchELF, o gerenciador de arquivos que vem com eles.",
            "Conecte o pendrive, ache o biosdrain nele e execute.",
            "Espere terminar e leve o pendrive para o PC.",
            "Guarde todos os arquivos juntos. O principal termina em .bin, ou .rom0, e tem cerca de 4 MB.",
          ] }, "Nenhum dos dois métodos muda o console de forma permanente. O guia completo, com os downloads, está na documentação do PCSX2: pcsx2.net/docs/setup/bios."]],
          ["Adicione ao Lince", [
            "Aperte Jogar em um jogo de PS2. Na primeira vez, o Lince pede a BIOS: escolha o arquivo .bin ou um .zip com ela. Ela fica guardada para todos os outros jogos.",
          ]],
          ["Se a BIOS não for aceita", [{ list: [
            "O arquivo principal precisa terminar em .bin. Se o biosdrain deu o nome .rom0, faça uma cópia e troque o final.",
            "Confira o tamanho. Um arquivo de poucos KB é uma cópia incompleta.",
            "O uLaunchELF não vê o pendrive? Tente outro, de preferência USB 2.0. Para o FreeDVDBoot, deixe o idioma do console em inglês.",
            "Se o console tem chip de desbloqueio, desligue o chip e copie de novo. O PCSX2 avisa que um chip ativo pode corromper a cópia.",
          ] }]],
        ],
        faq: [
          ["A região da BIOS importa?", "O Lince e o PCSX2 abrem jogos de outras regiões com ela. A região muda principalmente o idioma do menu do próprio console."],
          ["PS1 e PSP também precisam de BIOS?", "No Lince, não. Os emuladores deles abrem os jogos sem ela."],
          ["E o PS3?", "O PS3 usa um firmware oficial que a Sony oferece no site dela. O Lince baixa para você."],
        ],
      },
      es: {
        slug: "bios-de-ps2",
        title: "BIOS de PS2: qué es y cómo sacarla de tu consola | Lince",
        description:
          "Por qué PCSX2 pide la BIOS, cómo copiarla de tu propia PlayStation 2 con un USB, qué archivos deben aparecer y qué hacer cuando no la reconoce.",
        h1: "BIOS de PS2: qué es y cómo conseguir la tuya",
        lede: "Es el sistema que enciende la PlayStation 2. Sin ella no se abre ningún juego de PS2 en PCSX2, y no hay un sustituto libre.",
        sections: [
          ["Por qué tienes que copiarla", [
            "La BIOS es de Sony, así que PCSX2 y Lince no pueden incluirla ni decir dónde descargarla. El camino que recomienda el equipo de PCSX2 es copiarla de tu propia consola. Solo se hace una vez.",
          ]],
          ["Qué necesitas", [{ list: [
            "Tu PlayStation 2, funcionando.",
            "Un USB formateado en FAT32, con tabla de particiones MBR. Formatearlo borra lo que contiene.",
            "Una forma de ejecutar programas en la consola: una memory card con FreeMcBoot, para los modelos fat y la mayoría de los slim, o un DVD virgen con FreeDVDBoot, para muchos modelos slim.",
            "biosdrain, el programa gratis que PCSX2 recomienda para la copia.",
          ] }]],
          ["Cómo hacerlo", [{ steps: [
            "Pon biosdrain en el USB.",
            "Enciende la PS2 con FreeMcBoot o FreeDVDBoot y abre uLaunchELF, el gestor de archivos que traen.",
            "Conecta el USB, busca biosdrain en él y ejecútalo.",
            "Espera a que termine y lleva el USB al PC.",
            "Guarda todos los archivos juntos. El principal termina en .bin, o .rom0, y ocupa unos 4 MB.",
          ] }, "Ninguno de los dos métodos cambia la consola de forma permanente. La guía completa, con las descargas, está en la documentación de PCSX2: pcsx2.net/docs/setup/bios."]],
          ["Añádela a Lince", [
            "Pulsa Jugar en un juego de PS2. La primera vez, Lince pide la BIOS: elige el archivo .bin o un .zip que la contenga. Queda guardada para todos los demás juegos.",
          ]],
          ["Si no acepta la BIOS", [{ list: [
            "El archivo principal debe terminar en .bin. Si biosdrain lo llamó .rom0, haz una copia y cambia el final.",
            "Comprueba el tamaño. Un archivo de pocos KB es una copia incompleta.",
            "¿uLaunchELF no ve el USB? Prueba con otro, mejor USB 2.0. Para FreeDVDBoot, pon el idioma de la consola en inglés.",
            "Si la consola tiene un modchip, desactívalo y copia otra vez. PCSX2 avisa de que un chip activo puede dañar la copia.",
          ] }]],
        ],
        faq: [
          ["¿Importa la región de la BIOS?", "Lince y PCSX2 abren juegos de otras regiones con ella. La región cambia sobre todo el idioma del menú de la propia consola."],
          ["¿PS1 y PSP también necesitan BIOS?", "En Lince, no. Sus emuladores abren los juegos sin ella."],
          ["¿Y la PS3?", "La PS3 usa un firmware oficial que Sony ofrece en su web. Lince lo descarga por ti."],
        ],
      },
    },
  },
];
