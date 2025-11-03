import { GoogleGenAI, Chat, GenerateContentResponse, Type } from "@google/genai";

const getGenAI = () => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
}

export const analyzeVideoFrames = async (frames: string[], genre: string): Promise<string> => {
    const ai = getGenAI();
    const model = 'gemini-2.5-pro';
    
    const prompt = `
你是一位专业的电影分析师和剧本医生，尤其擅长分析【${genre}】类型的影片。你的任务是分析一系列视频帧，并生成四份文件：一份带有专业批注的电影剧本、一份详细的修改建议、一份分镜头脚本CSV，以及一份分镜头数据JSON。

**说明：**
1.  **完整性要求：** 你必须根据所有提供的帧来分析和还原完整的视频内容。不得以任何方式缩减或省略情节。
2.  **严格遵循格式：** 你必须严格按照下方指定的格式和分隔符输出所有四份文件。

---
### **第一部分：带批注的电影剧本**
*   **生成剧本：** 按照剧本格式要求（场景编号、人物、旁白、动作、对话等），生成完整剧本。
*   **专业批注：** 在剧本中，当你发现任何专业性不足之处（如情节平淡、对话乏力、节奏拖沓、动作描述不清等），请立即在该行下方插入批注。
*   **批注格式：** 批注必须用 \`<critique id="N">...</critique>\` 标签包裹，其中 \`N\` 是从1开始的唯一数字标识。批注内容应简明扼要地指出问题。

**剧本与批注范例：**
---
第一集

1-1 末世废墟 夜/内外
人物：陈晗，小柔
旁白：你是否体会过，被心爱的女人绿了能有多惨。
△陈晗在红色能量中向下坠落，双手向上挣扎。
<critique id="1">【专业性不足】: 开场动作描述“向下坠落”略显平淡，未能充分利用视觉元素制造悬念和冲击力。</critique>

【闪回】
△回忆中，小柔从背后紧紧拥抱陈晗，笑容灿烂。
小柔：老公你真棒！
<critique id="2">【专业性不足】: 对话过于直白，缺乏潜台词，未能展现人物关系的复杂性。</critique>
△一只戴黑手套的手将注射器刺入陈晗的脖颈。
【闪回结束】
---

---
### **第二部分：修改建议 (JSON)**
根据你在剧本中标记的所有批注，生成一个JSON数组。每个对象对应一个批注，包含以下键：
*   \`critiqueId\` (number): 与剧本中批注的 \`id\` 相对应。
*   \`issue\` (string): 对问题的详细阐述。
*   \`suggestions\` (array of strings): 提供三种不同的、具体可行的修改方案。
*   \`recommendation\` (string): 总结并推荐最适合的一条修改方案，并解释原因。

**修改建议JSON格式范例：**
---
[
  {
    "critiqueId": 1,
    "issue": "开场动作描述“向下坠落”略显平淡，未能充分利用视觉元素制造悬念和冲击力。",
    "suggestions": [
      "方案一：将描述改为“△陈晗的身体被无形的引力撕扯，在扭曲的红色光晕中螺旋坠落，指尖徒劳地抓向遥不可及的上方。”以增强动态感和绝望感。",
      "方案二：增加感官细节，如“△失重感攫住了陈晗，红色能量粒子像灼热的尘埃一样抽打着他的脸颊，他在一片死寂中无声地坠落。”",
      "方案三：从一个特写镜头开始，如“△一只向上伸出的手，手指因用力而弯曲。镜头拉远，揭示陈晗正在红色能量漩涡中坠落，眼神充满惊恐。”"
    ],
    "recommendation": "建议采用方案一。它不仅在视觉上更具冲击力，还通过“撕扯”和“螺旋”等词汇暗示了主角所处的危险和无助，与末世主题更为契合。"
  }
]
---

---
### **第三部分：分镜头脚本 (CSV)**
**严格使用 CSV 格式**，并仅包含以下表头：\`镜头号,时长 (预估),景别,机位/运镜,画面描述,台词/音效\`。
*   如果字段中包含逗号 (",") 或换行符，必须将整个字段内容用双引号 ("") 包裹。
---

---
### **第四部分：分镜头数据 (JSON)**
创建一个 JSON 数组，其中每个对象代表一个镜头，并包含以下键：\`shot\`, \`firstFrameIndex\`, \`keyFrameIndex\`, \`lastFrameIndex\`。
JSON 数组中的对象数量必须与 CSV 中的镜头行数完全匹配。
---

### **最终输出格式**
请将您的整个回复以 Markdown 格式组织。使用以下分隔符清楚地划分这四份文件。不要在这些部分之外包含任何其他文本或解释。

---SCREENPLAY---
[在此处生成您的带批注剧本]

---CRITIQUE_SUGGESTIONS---
[在此处生成您的修改建议 JSON]

---SHOTLIST_CSV---
[在此处生成您的分镜头脚本 CSV]

---SHOTLIST_DATA---
[在此处生成您的分镜头数据 JSON]
    `;

    const imageParts = frames.map(frame => ({
        inlineData: {
            mimeType: 'image/jpeg',
            data: frame,
        },
    }));

    const contents = {
        parts: [{ text: prompt }, ...imageParts],
    };

    const response: GenerateContentResponse = await ai.models.generateContent({
        model: model,
        contents: contents,
        config: {
            thinkingConfig: { thinkingBudget: 32768 }
        }
    });

    return response.text;
};


export const rewriteContent = async (originalScreenplay: string, originalShotListCSV: string, originalShotListData: any[], rewriteTemplate: string): Promise<string> => {
    const ai = getGenAI();
    const model = 'gemini-2.5-pro';
    
    // Clean the screenplay from critiques before sending it for rewriting.
    const cleanScreenplay = originalScreenplay.replace(/<critique id="\d+">[\s\S]*?<\/critique>\n?/g, '');
    const originalShotListDataStr = JSON.stringify(originalShotListData, null, 2);

    const prompt = `
你是一位富有创意的编剧和导演。你的任务是根据用户提供的新主题或内容，对现有的剧本和分镜头脚本进行“仿写再创作”。

**核心指令：**
1.  **严格遵循模板：** 你必须将下方提供的【原始剧本】、【原始分镜头脚本 CSV】和【原始分镜头数据 JSON】作为严格的结构和格式模板。
2.  **内容替换：** 用【用户提供的内容】中的新故事、角色、对话和主题，来替换原始文档中的情节。
3.  **保持结构一致：**
    *   保持与【原始剧本】完全相同的场景数量和格式。
    *   保持与【原始分镜头脚本 CSV】完全相同的镜头数量、景别顺序、大致时长和 CSV 格式。
    *   保持与【原始分镜头数据 JSON】完全相同的结构，仅更新内容以匹配新故事，但**不要改变帧索引值**。
4.  **输出格式：** 像原始分析一样，使用 \`---SCREENPLAY---\`, \`---SHOTLIST_CSV---\` 和 \`---SHOTLIST_DATA---\` 分隔符来组织你最终的输出。**不要**生成批注或修改建议。

**【用户提供的内容】**
---
${rewriteTemplate}
---

**【原始剧本】**
---
${cleanScreenplay}
---

**【原始分镜头脚本 CSV】**
---
${originalShotListCSV}
---

**【原始分镜头数据 JSON】**
---
${originalShotListDataStr}
---

请立即开始再创作。
`;

    const contents = {
        parts: [{ text: prompt }],
    };

    const response: GenerateContentResponse = await ai.models.generateContent({
        model: model,
        contents: contents,
        config: {
            thinkingConfig: { thinkingBudget: 32768 }
        }
    });

    return response.text;
};


export const analyzeImage = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
    const ai = getGenAI();
    const model = 'gemini-2.5-flash';

    const imagePart = {
        inlineData: {
            mimeType,
            data: base64Image,
        },
    };

    const textPart = { text: prompt };
    
    const contents = { parts: [textPart, imagePart] };

    const response: GenerateContentResponse = await ai.models.generateContent({
        model: model,
        contents: contents,
    });
    
    return response.text;
};

export const createChat = (): Chat => {
    const ai = getGenAI();
    return ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction: '你是一个为内容创作者服务、友好且乐于助人的 AI 助手。你可以回答关于电影制作、剧本写作、剪辑和创意想法的问题。',
        }
    });
};