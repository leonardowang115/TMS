window.logwire = {

    loadDivisions: false,


	 login: {
     // 配置自定义登录页面的属性
    src: '/assets/login.html'
		// title: '',
		// headerLogoImage: "/assets/img/trina_dl.png",
		// headerLogoStyle: {
		// 	width: "100%",
		// 	height: "100px",
		// 	marginLeft: "58px",
		// 	backgroundPosition: "left center",
		// 	backgroundColor: "transparent",
		// }
	},
    console: {
        title: '',
		image: '/assets/img/trina_log.png',
		headerLeftTitleStyle: {
            backgroundImage: 'url(/assets/img/trina_log.png)',
            backgroundRepeat: 'no-repeat',
            backgroundSize: '120px',
            backgroundPosition: 'left',
            paddingLeft: '245px',
            marginLeft: '20px'
			//fontSize: '16px'
        },
        headerLeftCustomStyle: {
            flex: '1',
            alignSelf: 'flex-end',
            marginLeft: '-77px',
            height: '70px'
        }
    },
    // },

    // home: {
    //     src: '/assets/home.html'
    // }

	showHeaderWhenEmbedded:false,

  aMap : {
    enabled : true,
    //key : '25bb9234f1ef63b0d6b93dee6203db88'
    key : '13ebcd41dcdfbf434ca74bfe8ae329dc'
    //高德 api key : 'eb6e3cdee41ea81142ff24f1e9b15182'
  }
}
/**
 * 绑定富文本编辑器和当前表单下的某个表单组件。
 * 当这个表单组件进入不可编辑状态时，callback 会触发并传入参数 { disabled: true }
 * 当这个表单组件进入不可编辑状态时，callback 会触发并传入参数 { disabled: false }
 * @param formName 表单的 name 属性名
 * @param fieldName 表单项的 name 属性名
 * @param callback 状态变化时的回调函数，开发者在调用这个方法时，需要自己写回调如何根据状态改变富文本编辑器的状态
 */
window.bindRichTextEditorToFormItemComponent = function (formName, fieldName, callback) {
  for (let dom of document.querySelectorAll('.form-wrapper')) {
    if (dom &&
      dom['__vue__'] &&
      window._.get(dom['__vue__'], 'attributes.name') === formName
    ) {
      var elFormVm = dom['__vue__'].$children[0]
      for (var elColVm of elFormVm.$children) {
        for (var elFormItemVm of elColVm.$children) {
          if (window._.get(elFormItemVm, 'attributes.name') === fieldName) {
            elFormItemVm.$watch('disabled', function (value) {
              callback({ disabled: value })
            }, { immediate: true})
            return
          }
        }
      }
    }
  }
  console.error(`[RichTextEditor] 未发现合适的组件，formName: ${formName}, fieldName: ${fieldName}`)
}
