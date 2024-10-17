//insert save前获取i_transaction_no
eventHandlers.lw_podQueryInsertBefore = function ($, event) {
  var header = event.data.data.header;
  if (_isNullOrEmpty(header.pod_no)) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.batch_no_verify"))
  }

  var existed = $.queryService.select("lw_pod")
  .eq('pod_no',header.pod_no)
  .findAll()
  existed.forEach(function(r){
    throw    ($.getProject().getMessageSourceAccessor().getMessage("response.existing_batch_no"))  +   ' [  ' + header.pod_no + ' ]'
  })

  var shipment =  $.queryService.select("shipment")
    .eq("shipment_gid",header.shipment_gid)
    .find()


  if (shipment.attribute_number4 !='1' && header.pod_type == '1'  ) throw '仅允许国内运单添加货单编号'

}



//insert after后 更新 SHIPMENT.parcel_zone 货单编号上传状态
eventHandlers.lw_podQueryInsertAfter = function ($, event) {
  var header = event.data.data.header;

  var shipment =  $.queryService.select("shipment")
    .eq("shipment_gid",header.shipment_gid)
    .find()

  shipment.put('attribute_number6',(shipment.attribute_number6 + 1))

  if (!$.queryService.update("shipment",shipment,"attribute_number6")) {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
  }


}
