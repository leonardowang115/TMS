function logmsg(msg) {
    common.getLogger("**********ob_test.js**********").info(msg);
}

//国际基础订单发放校验公共方法
common.tmObSeaCheckToRelease = function($,tmOrderBase,tmOrderBaseLines){
  //1、基础订单校验
  //1.1、版本号
  if (common.isNullOrEmptyNew(tmOrderBase)) {
    //请勾选基础订单进行操作
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkTmOrderBaseIsNull", args, "默认内容");
  }
  var tmOrderBaseDataBase = $.queryService.select("tm_order_base").eq("id",tmOrderBase.id).find();
  if (common.isNullOrEmptyNew(tmOrderBaseDataBase)) {
    //基础订单[{0}]已被他人更新，请刷新后重试
    var args=[tmOrderBase.order_base_no]
    throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBVersion", args, "默认内容");
  }
  //1.2、校验是否需要订舱委托且是否订舱委托完成
  if (tmOrderBaseDataBase.booking_status == 'unbooking' || tmOrderBaseDataBase.booking_status == 'booking_commission' || _isNullOrEmpty(tmOrderBaseDataBase.booking_status)) {
    // 未订舱委托，则校验是否需要订舱委托--海运非FOB
    if (tmOrderBaseDataBase.inco_term_gid != 'FOB' && tmOrderBaseDataBase.inco_term_gid != 'FCA') {
      if (_isNullOrEmpty(tmOrderBaseDataBase.transport_mode)) {
        //基础订单[{0}]未填写运输方式
        var args=[tmOrderBase.order_base_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
      }else {
        if (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3') {
          throw '基础订单['+ tmOrderBaseDataBase.order_base_xid +']未完成订舱委托'
        }
      }
    }
  }
  //2、基础订单明细校验
}

//基础订单-国际业务-按明细发放
actions.tmObSeaReleaseToOrByLines = function($,namespace, request, response) {
  //一、接收页面传来的数据
  $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  var rows = request.body.selectedRows;
  var linesData = request.body.aux.linesData;
  var selectAll = request.body.aux.selectAll;
  logmsg("=====obSeaReleaseToOrByLines-rows=====" + rows);
  logmsg("=====obSeaReleaseToOrByLines-selectAll=====" + selectAll);
  var check_map = common.hashMap();

  var order_release_no = $.businessNumberService.generateByCode("order_release_no");

  // 二、按明细发放时，判断是否勾选明细数据行，否则全部发放，是则按勾选的明细数据发放
  if (linesData.size() <= 0 || selectAll) {
    //三、未勾选明细数据，或全选了明细数据，则基础订单全部发放
    for (var i = 0; i < rows.length; i++) {
      //3.1、循环基础订单，分别全量发放
    }
  }else {
    //四、勾选了部分明细数据，则将对应的明细全部发放
  }
}
