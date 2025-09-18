function logmsg(msg) {
    common.getLogger("****************tm_abnormal_all.js****************").info(msg);
}
/**
* 异常管理--》删除
* 描述：仅可在新建、三个驳回状态阶段操作；仅可异常发起人删除----即对应的insertUser字段用户;
* @param $
* @auth hss 20241024
*/
eventHandlers.abnormal_event_delete_before = function ($, event) {
    var header = event.data.header;
    var userName = $.userName;//当前登录用户
    var allStatus = ['New', 'CustomsReject', 'PurchaseReject', 'LogisticsReject','FINReject'];
    logger.info("=====3333======"+allStatus.indexOf(header.status))
   //判断异常状态
   if(allStatus.indexOf(header.status) === -1){
      throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_delete_before.delete_status")
   }
   //判断当前用户是否与创建用户一致
   if(header.insert_user!=userName){
      throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_delete_before.delete_consistent")
   }
}
eventHandlers.tm_abnormal_event_cost_insert_before = function ($, event) {
    var header = event.data.data.header
    if(common.isNullOrEmpty(header)){//小程序兼用
        header = event.data.data;
    }
    logmsg("请求的数据为"+common.toJson(header))
    var head= $.queryService.select("tm_abnormal_event").eq("id",header.abnormal_event_id).find()

    if (common.isNullOrEmpty(header.cost_classification)) {
      throw '明细费用大类不能为空'
    }
    if (common.isNullOrEmpty(header.rate_item)) {
      throw '明细费用项不能为空'
    }
    if (common.isNullOrEmpty(header.money) || header.money == 0) {
      throw '明细金额不能为空或为0'
    }
    if (common.isNullOrEmpty(header.currency)) {
      throw '明细币种不能为空'
    }else {
      var rate_currency = $.queryService.select("rate_currency").eq("code",header.currency).count();
      if (rate_currency ==0) {
        throw '明细币种['+ header.currency +']不存在或失效'
      }
    }
    var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",header.rate_item).eq("execute_bu", (head.execute_bu=='MMBU' ? 'CMBU' : head.execute_bu)).count();
    if(costBase==0){
        throw '费用项['+ header.rate_item+']不存在或者失效，请联系管理员维护对应的基础参数！'
    }

    if (common.isNullOrEmpty(header.pricing_method)) {
      if (common.isNullOrEmpty(head.shipment_no)) {
        header.pricing_method = '按票'
      }else if (head.order_type.toString().indexOf('国际')>=0) {
        header.pricing_method = '按柜'
      }else if (head.order_type.toString().indexOf('国内')>=0) {
        header.pricing_method = '按车'
      }
    }
}

eventHandlers.tm_abnormal_event_cost_update_before = function ($, event) {
    var header = event.data.data.header
    if(common.isNullOrEmpty(header)){//小程序兼用
        header = event.data.data;
    }
    logmsg("请求的数据为"+common.toJson(header))
    var head= $.queryService.select("tm_abnormal_event").eq("id",header.abnormal_event_id).find()

    if (common.isNullOrEmpty(header.cost_classification)) {
      throw '明细费用大类不能为空'
    }
    if (common.isNullOrEmpty(header.rate_item)) {
      throw '明细费用项不能为空'
    }
    if (common.isNullOrEmpty(header.money) || header.money == 0) {
      throw '明细金额不能为空或为0'
    }
    if (common.isNullOrEmpty(header.currency)) {
      throw '明细币种不能为空'
    }else {
      var rate_currency = $.queryService.select("rate_currency").eq("code",header.currency).count();
      if (rate_currency ==0) {
        throw '明细币种['+ header.currency +']不存在或失效'
      }
    }
    var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",header.rate_item).eq("execute_bu", (head.execute_bu=='MMBU' ? 'CMBU' : head.execute_bu)).count();
    if(costBase==0){
        throw '费用项['+ header.rate_item+']不存在或者失效，请联系管理员维护对应的基础参数！'
    }

    if (common.isNullOrEmpty(header.pricing_method)) {
      if (common.isNullOrEmpty(head.shipment_no)) {
        header.pricing_method = '按票'
      }else if (head.order_type.toString().indexOf('国际')>=0) {
        header.pricing_method = '按柜'
      }else if (head.order_type.toString().indexOf('国内')>=0) {
        header.pricing_method = '按车'
      }
    }
}
