// components/markdown-viewer/index.js
const markdownUtils = require('../../utils/markdown')

Component({
  properties: {
    content: {
      type: String,
      value: ''
    },
    selectable: {
      type: Boolean,
      value: true
    }
  },

  data: {
    nodes: [],
    parsedNodes: []
  },

  observers: {
    'content': function(content) {
      if (content) {
        this.parseContent(content)
      } else {
        this.setData({ nodes: [], parsedNodes: [] })
      }
    }
  },

  methods: {
    parseContent(content) {
      try {
        // 解析 Markdown
        const parsedNodes = markdownUtils.parseMarkdown(content)
        const richTextNodes = markdownUtils.toRichTextNodes(parsedNodes)

        this.setData({
          parsedNodes,
          nodes: richTextNodes
        })
      } catch (e) {
        console.error('Markdown 解析失败:', e)
        // 降级为纯文本
        this.setData({
          parsedNodes: [{ type: 'paragraph', children: [{ type: 'text', text: content }] }],
          nodes: [{
            name: 'p',
            children: [{ type: 'text', text: content }]
          }]
        })
      }
    },

    // 处理链接点击
    onLinkTap() {}
  }
})